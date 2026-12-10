// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxDER: just enough DER (X.690) for a PKCS #10 request (RFC 2986) with an EC P-256 key (RFC 5480), an
// extension request carrying subjectAltName (RFC 5280 §4.2.1.6), and ECDSA with SHA-256 (RFC 5758). Lengths use the
// definite form; every value is built from caller strings, so the subject and names are validated here.
#import "AstryxDER.h"

#import <arpa/inet.h>

NSData *AstryxDER(uint8_t tag, NSData *content)
{
  NSMutableData *out = [NSMutableData dataWithBytes:&tag length:1];
  NSUInteger length = content.length;
  if (length < 0x80) {
    uint8_t byte = (uint8_t)length;
    [out appendBytes:&byte length:1];
  } else {
    uint8_t bytes[8];
    int count = 0;
    for (NSUInteger rest = length; rest > 0; rest >>= 8) bytes[count++] = (uint8_t)(rest & 0xFF);
    uint8_t head = (uint8_t)(0x80 | count);
    [out appendBytes:&head length:1];
    for (int i = count - 1; i >= 0; i--) [out appendBytes:&bytes[i] length:1];
  }
  [out appendData:content];
  return out;
}

static NSData *AstryxJoin(NSArray<NSData *> *items)
{
  NSMutableData *out = [NSMutableData data];
  for (NSData *item in items) [out appendData:item];
  return out;
}

NSData *AstryxDERSequence(NSArray<NSData *> *items)
{
  return AstryxDER(0x30, AstryxJoin(items));
}

NSData *AstryxDERSet(NSArray<NSData *> *items)
{
  // DER orders SET OF by encoding; every SET built here has one element or is sorted by the caller.
  NSArray *sorted = [items sortedArrayUsingComparator:^NSComparisonResult(NSData *a, NSData *b) {
    NSUInteger n = MIN(a.length, b.length);
    int c = memcmp(a.bytes, b.bytes, n);
    if (c != 0) return c < 0 ? NSOrderedAscending : NSOrderedDescending;
    return a.length == b.length ? NSOrderedSame : (a.length < b.length ? NSOrderedAscending : NSOrderedDescending);
  }];
  return AstryxDER(0x31, AstryxJoin(sorted));
}

NSData *_Nullable AstryxDEROID(NSString *dotted)
{
  NSArray<NSString *> *parts = [dotted componentsSeparatedByString:@"."];
  if (parts.count < 2) return nil;
  NSMutableArray<NSNumber *> *arcs = [NSMutableArray array];
  NSCharacterSet *digits = NSCharacterSet.decimalDigitCharacterSet.invertedSet;
  for (NSString *part in parts) {
    if (part.length == 0 || part.length > 18 || [part rangeOfCharacterFromSet:digits].location != NSNotFound) return nil;
    [arcs addObject:@(strtoull(part.UTF8String, NULL, 10))];
  }
  unsigned long long first = arcs[0].unsignedLongLongValue, second = arcs[1].unsignedLongLongValue;
  if (first > 2 || (first < 2 && second > 39)) return nil;
  NSMutableData *body = [NSMutableData data];
  NSMutableArray<NSNumber *> *values = [NSMutableArray arrayWithObject:@(first * 40 + second)];
  [values addObjectsFromArray:[arcs subarrayWithRange:NSMakeRange(2, arcs.count - 2)]];
  for (NSNumber *value in values) {
    unsigned long long v = value.unsignedLongLongValue;
    uint8_t chunk[10];
    int n = 0;
    do {
      chunk[n++] = (uint8_t)(v & 0x7F);
      v >>= 7;
    } while (v > 0);
    for (int i = n - 1; i >= 0; i--) {
      uint8_t byte = chunk[i] | (i > 0 ? 0x80 : 0);
      [body appendBytes:&byte length:1];
    }
  }
  return AstryxDER(0x06, body);
}

NSString *_Nullable AstryxNameAttributeOID(NSString *type)
{
  static NSDictionary<NSString *, NSString *> *known;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    known = @{
      @"CN" : @"2.5.4.3", @"SERIALNUMBER" : @"2.5.4.5", @"C" : @"2.5.4.6", @"L" : @"2.5.4.7", @"ST" : @"2.5.4.8",
      @"O" : @"2.5.4.10", @"OU" : @"2.5.4.11", @"UID" : @"0.9.2342.19200300.100.1.1",
      @"DC" : @"0.9.2342.19200300.100.1.25", @"EMAILADDRESS" : @"1.2.840.113549.1.9.1",
    };
  });
  NSString *oid = known[type.uppercaseString];
  if (oid != nil) return oid;
  return AstryxDEROID(type) != nil ? type : nil;
}

static BOOL AstryxIsASCII(NSString *value)
{
  return [value canBeConvertedToEncoding:NSASCIIStringEncoding];
}

static BOOL AstryxIsPrintable(NSString *value)
{
  NSCharacterSet *allowed = [NSCharacterSet characterSetWithCharactersInString:@"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 '()+,-./:=?"];
  return [value rangeOfCharacterFromSet:allowed.invertedSet].location == NSNotFound;
}

NSData *_Nullable AstryxDERName(NSArray<NSDictionary<NSString *, NSString *> *> *fields, NSString *_Nullable *_Nullable error)
{
  NSMutableArray<NSData *> *rdns = [NSMutableArray array];
  for (NSDictionary<NSString *, NSString *> *field in fields) {
    NSString *type = field[@"type"] ?: @"";
    NSString *value = field[@"value"] ?: @"";
    NSString *oid = AstryxNameAttributeOID(type);
    if (oid == nil || value.length == 0 || value.length > 256) {
      if (error) *error = [NSString stringWithFormat:@"Unsupported or empty subject field %@", type];
      return nil;
    }
    NSData *encoded;
    if ([oid isEqualToString:@"2.5.4.6"]) {
      if (value.length != 2 || !AstryxIsPrintable(value)) {
        if (error) *error = @"C is a two-letter country code";
        return nil;
      }
      encoded = AstryxDER(0x13, [value dataUsingEncoding:NSASCIIStringEncoding]); // PrintableString
    } else if ([oid isEqualToString:@"1.2.840.113549.1.9.1"] || [oid isEqualToString:@"0.9.2342.19200300.100.1.25"]) {
      if (!AstryxIsASCII(value)) {
        if (error) *error = [NSString stringWithFormat:@"%@ must be ASCII", type];
        return nil;
      }
      encoded = AstryxDER(0x16, [value dataUsingEncoding:NSASCIIStringEncoding]); // IA5String
    } else {
      encoded = AstryxDER(0x0C, [value dataUsingEncoding:NSUTF8StringEncoding]); // UTF8String
    }
    [rdns addObject:AstryxDERSet(@[ AstryxDERSequence(@[ AstryxDEROID(oid), encoded ]) ])];
  }
  if (rdns.count == 0) {
    if (error) *error = @"The subject needs at least one field";
    return nil;
  }
  return AstryxDERSequence(rdns);
}

static NSData *_Nullable AstryxIPBytes(NSString *value)
{
  struct in_addr v4;
  struct in6_addr v6;
  if (inet_pton(AF_INET, value.UTF8String, &v4) == 1) return [NSData dataWithBytes:&v4 length:4];
  if (inet_pton(AF_INET6, value.UTF8String, &v6) == 1) return [NSData dataWithBytes:&v6 length:16];
  return nil;
}

NSData *_Nullable AstryxDERGeneralNames(NSArray<NSDictionary<NSString *, NSString *> *> *names, NSString *_Nullable *_Nullable error)
{
  NSMutableArray<NSData *> *items = [NSMutableArray array];
  for (NSDictionary<NSString *, NSString *> *name in names) {
    NSString *type = (name[@"type"] ?: @"").lowercaseString;
    NSString *value = name[@"value"] ?: @"";
    if (value.length == 0 || value.length > 1024) {
      if (error) *error = @"An empty or oversized alternative name";
      return nil;
    }
    if ([type isEqualToString:@"upn"]) {
      NSData *inner = AstryxDER(0xA0, AstryxDER(0x0C, [value dataUsingEncoding:NSUTF8StringEncoding]));
      [items addObject:AstryxDER(0xA0, AstryxJoin(@[ AstryxDEROID(@"1.3.6.1.4.1.311.20.2.3"), inner ]))];
      continue;
    }
    if ([type isEqualToString:@"ip"]) {
      NSData *bytes = AstryxIPBytes(value);
      if (bytes == nil) {
        if (error) *error = [NSString stringWithFormat:@"Not an IP address: %@", value];
        return nil;
      }
      [items addObject:AstryxDER(0x87, bytes)];
      continue;
    }
    uint8_t tag = [type isEqualToString:@"email"] ? 0x81 : [type isEqualToString:@"dns"] ? 0x82 : [type isEqualToString:@"uri"] ? 0x86 : 0;
    if (tag == 0 || !AstryxIsASCII(value)) {
      if (error) *error = [NSString stringWithFormat:@"Unsupported alternative name %@ (email, dns, uri and ip are ASCII)", type];
      return nil;
    }
    [items addObject:AstryxDER(tag, [value dataUsingEncoding:NSASCIIStringEncoding])];
  }
  return AstryxDERSequence(items);
}

NSData *AstryxDERECPublicKeyInfo(NSData *x963)
{
  NSData *algorithm = AstryxDERSequence(@[ AstryxDEROID(@"1.2.840.10045.2.1"), AstryxDEROID(@"1.2.840.10045.3.1.7") ]);
  NSMutableData *bits = [NSMutableData dataWithLength:1];
  [bits appendData:x963];
  return AstryxDERSequence(@[ algorithm, AstryxDER(0x03, bits) ]);
}

NSData *AstryxDERRequestInfo(NSData *name, NSData *publicKeyInfo, NSData *_Nullable generalNames)
{
  uint8_t zero = 0;
  NSData *version = AstryxDER(0x02, [NSData dataWithBytes:&zero length:1]);
  NSData *attributes;
  if (generalNames != nil && generalNames.length > 2) {
    NSData *extension = AstryxDERSequence(@[ AstryxDEROID(@"2.5.29.17"), AstryxDER(0x04, generalNames) ]);
    NSData *request = AstryxDERSequence(@[ AstryxDEROID(@"1.2.840.113549.1.9.14"), AstryxDERSet(@[ AstryxDERSequence(@[ extension ]) ]) ]);
    attributes = AstryxDER(0xA0, request);
  } else {
    attributes = AstryxDER(0xA0, [NSData data]);
  }
  return AstryxDERSequence(@[ version, name, publicKeyInfo, attributes ]);
}

NSData *AstryxDERSignedRequest(NSData *requestInfo, NSData *ecdsaSignature)
{
  NSData *algorithm = AstryxDERSequence(@[ AstryxDEROID(@"1.2.840.10045.4.3.2") ]);
  NSMutableData *bits = [NSMutableData dataWithLength:1];
  [bits appendData:ecdsaSignature];
  return AstryxDERSequence(@[ requestInfo, algorithm, AstryxDER(0x03, bits) ]);
}

NSString *AstryxPEM(NSData *der, NSString *label)
{
  NSString *base64 = [der base64EncodedStringWithOptions:NSDataBase64Encoding64CharacterLineLength | NSDataBase64EncodingEndLineWithLineFeed];
  return [NSString stringWithFormat:@"-----BEGIN %@-----\n%@\n-----END %@-----\n", label, base64, label];
}

NSArray<NSData *> *AstryxPEMBlocks(NSString *text, NSString *label)
{
  NSMutableArray<NSData *> *blocks = [NSMutableArray array];
  NSString *begin = [NSString stringWithFormat:@"-----BEGIN %@-----", label];
  NSString *end = [NSString stringWithFormat:@"-----END %@-----", label];
  NSScanner *scanner = [NSScanner scannerWithString:text];
  scanner.charactersToBeSkipped = nil;
  while (!scanner.isAtEnd) {
    [scanner scanUpToString:begin intoString:NULL];
    if (![scanner scanString:begin intoString:NULL]) break;
    NSString *body = nil;
    [scanner scanUpToString:end intoString:&body];
    if (![scanner scanString:end intoString:NULL]) break;
    NSData *der = [[NSData alloc] initWithBase64EncodedString:body ?: @"" options:NSDataBase64DecodingIgnoreUnknownCharacters];
    if (der.length > 0) [blocks addObject:der];
  }
  return blocks;
}
