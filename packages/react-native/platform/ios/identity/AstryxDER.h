// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A minimal DER encoder for building a PKCS #10 certificate signing request
// (AstryxClientIdentity).
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/** One tag-length-value. */
FOUNDATION_EXPORT NSData *AstryxDER(uint8_t tag, NSData *content);
FOUNDATION_EXPORT NSData *AstryxDERSequence(NSArray<NSData *> *items);
FOUNDATION_EXPORT NSData *AstryxDERSet(NSArray<NSData *> *items);
/** An OBJECT IDENTIFIER from its dotted form; nil when malformed. */
FOUNDATION_EXPORT NSData *_Nullable AstryxDEROID(NSString *dotted);

/** An attribute type name (`CN`, `O`, …) or dotted OID; nil when unknown or malformed. */
FOUNDATION_EXPORT NSString *_Nullable AstryxNameAttributeOID(NSString *type);

/** A subject Name (SEQUENCE OF RDN, one attribute each) from `{type, value}` pairs; nil with `error` set on bad input. */
FOUNDATION_EXPORT NSData *_Nullable AstryxDERName(NSArray<NSDictionary<NSString *, NSString *> *> *fields, NSString *_Nullable *_Nullable error);

/** The subjectAltName extension value (GeneralNames) from `{type, value}` pairs; nil with `error` set on bad input. */
FOUNDATION_EXPORT NSData *_Nullable AstryxDERGeneralNames(NSArray<NSDictionary<NSString *, NSString *> *> *names, NSString *_Nullable *_Nullable error);

/** The SubjectPublicKeyInfo of a P-256 public key given as its 65-byte X9.63 form (04 ‖ X ‖ Y). */
FOUNDATION_EXPORT NSData *AstryxDERECPublicKeyInfo(NSData *x963);

/**
 * The CertificationRequestInfo to sign (version 0, subject, the key, and an extension request with `altNames` when
 * given) and, with its signature, the full request.
 */
FOUNDATION_EXPORT NSData *AstryxDERRequestInfo(NSData *name, NSData *publicKeyInfo, NSData *_Nullable generalNames);
FOUNDATION_EXPORT NSData *AstryxDERSignedRequest(NSData *requestInfo, NSData *ecdsaSignature);

/** PEM with the given label (`CERTIFICATE REQUEST`), base64 wrapped at 64 columns. */
FOUNDATION_EXPORT NSString *AstryxPEM(NSData *der, NSString *label);
/** The DER payloads of every PEM block of `label` in `text` (`CERTIFICATE`). */
FOUNDATION_EXPORT NSArray<NSData *> *AstryxPEMBlocks(NSString *text, NSString *label);

NS_ASSUME_NONNULL_END
