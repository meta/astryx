// Copyright (c) Meta Platforms, Inc. and affiliates.

#import "AstryxUntrustedFetch.h"

static NSSet<NSString *> *AstryxUntrustedDroppedHeaders(void)
{
  static NSSet<NSString *> *dropped;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    dropped = [NSSet setWithArray:@[ @"cookie", @"cookie2", @"host", @"content-length", @"connection", @"transfer-encoding", @"origin", @"referer", @"keep-alive", @"upgrade", @"te", @"trailer", @"proxy-authorization", @"proxy-connection", @"proxy-authenticate" ]];
  });
  return dropped;
}

static NSDictionary *AstryxUntrustedError(NSString *reason, NSString *message, NSString *url)
{
  return @{@"status" : @"error", @"reason" : reason, @"message" : message, @"httpStatus" : @0, @"statusText" : @"", @"headers" : @[], @"url" : url ?: @"", @"bodyBase64" : @"", @"bytes" : @0};
}

/** One task's state: its bytes so far, the caller's cap, and the completion (called once). */
@interface AstryxUntrustedTask : NSObject
@property (nonatomic, strong) NSMutableData *data;
@property (nonatomic) long long maxBytes;
@property (nonatomic) BOOL tooLarge;
@property (nonatomic, copy) NSString *url;
@property (nonatomic, copy) void (^completion)(NSDictionary *);
@end
@implementation AstryxUntrustedTask
@end

@interface AstryxUntrustedSessionDelegate : NSObject <NSURLSessionDataDelegate>
@end

@implementation AstryxUntrustedSessionDelegate {
  NSMutableDictionary<NSNumber *, AstryxUntrustedTask *> *_tasks;
  NSLock *_lock;
}

- (instancetype)init
{
  if (self = [super init]) {
    _tasks = [NSMutableDictionary dictionary];
    _lock = [NSLock new];
  }
  return self;
}

- (void)track:(NSURLSessionTask *)task state:(AstryxUntrustedTask *)state
{
  [_lock lock];
  _tasks[@(task.taskIdentifier)] = state;
  [_lock unlock];
}

- (AstryxUntrustedTask *)stateOf:(NSURLSessionTask *)task
{
  [_lock lock];
  AstryxUntrustedTask *state = _tasks[@(task.taskIdentifier)];
  [_lock unlock];
  return state;
}

- (void)forget:(NSURLSessionTask *)task
{
  [_lock lock];
  [_tasks removeObjectForKey:@(task.taskIdentifier)];
  [_lock unlock];
}

// No redirect is followed: the 3xx is the response (the handler below receives it as the task's response).
- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task willPerformHTTPRedirection:(NSHTTPURLResponse *)response newRequest:(NSURLRequest *)request completionHandler:(void (^)(NSURLRequest *_Nullable))completionHandler
{
  completionHandler(nil);
}

// No identity, ever: a client-certificate challenge is refused (the server then decides without one); server trust is the system's.
- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task didReceiveChallenge:(NSURLAuthenticationChallenge *)challenge completionHandler:(void (^)(NSURLSessionAuthChallengeDisposition, NSURLCredential *_Nullable))completionHandler
{
  NSString *method = challenge.protectionSpace.authenticationMethod;
  if ([method isEqualToString:NSURLAuthenticationMethodClientCertificate]) {
    completionHandler(NSURLSessionAuthChallengeRejectProtectionSpace, nil);
    return;
  }
  if ([method isEqualToString:NSURLAuthenticationMethodServerTrust]) {
    completionHandler(NSURLSessionAuthChallengePerformDefaultHandling, nil);
    return;
  }
  // HTTP auth and anything else: nothing is offered (no shared credentials on this path).
  completionHandler(NSURLSessionAuthChallengeRejectProtectionSpace, nil);
}

- (void)URLSession:(NSURLSession *)session dataTask:(NSURLSessionDataTask *)dataTask didReceiveData:(NSData *)data
{
  AstryxUntrustedTask *state = [self stateOf:dataTask];
  if (state == nil) return;
  [state.data appendData:data];
  if (state.maxBytes > 0 && (long long)state.data.length > state.maxBytes) {
    state.tooLarge = YES;
    [dataTask cancel];
  }
}

- (void)URLSession:(NSURLSession *)session task:(NSURLSessionTask *)task didCompleteWithError:(NSError *_Nullable)error
{
  AstryxUntrustedTask *state = [self stateOf:task];
  [self forget:task];
  if (state == nil) return;
  void (^completion)(NSDictionary *) = state.completion;
  if (state.tooLarge) {
    completion(AstryxUntrustedError(@"too-large", [NSString stringWithFormat:@"The body passed the caller's maxBytes (%lld)", state.maxBytes], state.url));
    return;
  }
  if (error != nil) {
    NSString *reason = (error.code == NSURLErrorTimedOut) ? @"timeout" : @"network";
    completion(AstryxUntrustedError(reason, error.localizedDescription ?: @"", state.url));
    return;
  }
  NSHTTPURLResponse *response = [task.response isKindOfClass:NSHTTPURLResponse.class] ? (NSHTTPURLResponse *)task.response : nil;
  if (response == nil) {
    completion(AstryxUntrustedError(@"network", @"No HTTP response", state.url));
    return;
  }
  NSMutableArray *headers = [NSMutableArray array];
  [response.allHeaderFields enumerateKeysAndObjectsUsingBlock:^(id key, id value, BOOL *stop) {
    if ([key isKindOfClass:NSString.class] && [value isKindOfClass:NSString.class]) [headers addObject:@{@"name" : key, @"value" : value}];
  }];
  completion(@{
    @"status" : @"ok",
    @"reason" : @"",
    @"message" : @"",
    @"httpStatus" : @(response.statusCode),
    @"statusText" : [NSHTTPURLResponse localizedStringForStatusCode:response.statusCode] ?: @"",
    @"headers" : headers,
    @"url" : state.url,
    @"bodyBase64" : [state.data base64EncodedStringWithOptions:0],
    @"bytes" : @(state.data.length),
  });
}

@end

@implementation AstryxUntrustedFetch

static AstryxUntrustedSessionDelegate *sDelegate;
static NSURLSession *sSession;

+ (NSURLSession *)session
{
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    NSURLSessionConfiguration *configuration = [NSURLSessionConfiguration ephemeralSessionConfiguration];
    configuration.HTTPCookieStorage = nil;
    configuration.HTTPCookieAcceptPolicy = NSHTTPCookieAcceptPolicyNever;
    configuration.HTTPShouldSetCookies = NO;
    configuration.URLCache = nil;
    configuration.requestCachePolicy = NSURLRequestReloadIgnoringLocalAndRemoteCacheData;
    configuration.URLCredentialStorage = nil;
    configuration.TLSMinimumSupportedProtocolVersion = tls_protocol_version_TLSv12;
    sDelegate = [AstryxUntrustedSessionDelegate new];
    sSession = [NSURLSession sessionWithConfiguration:configuration delegate:sDelegate delegateQueue:nil];
  });
  return sSession;
}

+ (nullable NSURL *)acceptURL:(nullable NSString *)url reason:(NSString *_Nullable *_Nullable)reason message:(NSString *_Nullable *_Nullable)message
{
  NSURL *parsed = url.length > 0 ? [NSURL URLWithString:url] : nil;
  NSString *why = nil;
  if (parsed == nil || parsed.scheme == nil) why = @"fetchUntrusted takes an absolute https URL";
  else if (![parsed.scheme.lowercaseString isEqualToString:@"https"]) why = @"fetchUntrusted takes https only";
  else if (parsed.host.length == 0) why = @"fetchUntrusted takes a URL with a host";
  else if (parsed.user.length > 0 || parsed.password.length > 0) why = @"fetchUntrusted takes a URL without credentials";
  if (why != nil) {
    if (reason) *reason = @"invalid-url";
    if (message) *message = why;
    return nil;
  }
  return parsed;
}

+ (BOOL)sendsHeader:(NSString *)name value:(NSString *)value
{
  NSString *lower = [name stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceCharacterSet].lowercaseString;
  if (lower.length == 0 || [AstryxUntrustedDroppedHeaders() containsObject:lower] || [lower hasPrefix:@"proxy-"]) return NO;
  return [value rangeOfCharacterFromSet:NSCharacterSet.newlineCharacterSet].location == NSNotFound;
}

+ (void)run:(nullable NSString *)url method:(nullable NSString *)method headers:(NSArray<NSDictionary<NSString *, NSString *> *> *)headers connectTimeoutMs:(double)connectTimeoutMs totalTimeoutMs:(double)totalTimeoutMs maxBytes:(long long)maxBytes completion:(void (^)(NSDictionary *))completion
{
  NSString *reason = nil;
  NSString *message = nil;
  NSURL *parsed = [self acceptURL:url reason:&reason message:&message];
  if (parsed == nil) {
    completion(AstryxUntrustedError(reason, message, url ?: @""));
    return;
  }
  NSString *verb = (method ?: @"GET").uppercaseString;
  if (![verb isEqualToString:@"GET"] && ![verb isEqualToString:@"HEAD"]) {
    completion(AstryxUntrustedError(@"invalid-request", @"fetchUntrusted sends GET or HEAD", parsed.absoluteString));
    return;
  }
  NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:parsed];
  request.HTTPMethod = verb;
  request.HTTPShouldHandleCookies = NO;
  request.cachePolicy = NSURLRequestReloadIgnoringLocalAndRemoteCacheData;
  // NSURLSession has one per-request timeout and it is an IDLE timeout (no bytes for that long, mid-body included), not
  // a connect timeout: it is set to the total, and the total bound itself is the timer below that cancels the task. The
  // connect phase has no separate bound on iOS (the spec says so); Android bounds it with connectTimeoutMs.
  (void)connectTimeoutMs;
  request.timeoutInterval = MAX(1.0, totalTimeoutMs) / 1000.0;
  for (NSDictionary *header in headers) {
    NSString *name = header[@"name"];
    NSString *value = header[@"value"];
    if ([name isKindOfClass:NSString.class] && [value isKindOfClass:NSString.class] && [self sendsHeader:name value:value]) {
      [request setValue:value forHTTPHeaderField:[name stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceCharacterSet]];
    }
  }
  AstryxUntrustedTask *state = [AstryxUntrustedTask new];
  state.data = [NSMutableData data];
  state.maxBytes = maxBytes;
  state.url = parsed.absoluteString;
  __block BOOL done = NO;
  NSLock *doneLock = [NSLock new];
  state.completion = ^(NSDictionary *result) {
    [doneLock lock];
    BOOL first = !done;
    done = YES;
    [doneLock unlock];
    if (first) completion(result);
  };
  NSURLSession *session = [self session];
  NSURLSessionDataTask *task = [session dataTaskWithRequest:request];
  [sDelegate track:task state:state];
  [task resume];
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(MAX(1.0, totalTimeoutMs) * NSEC_PER_MSEC)), dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
    [doneLock lock];
    BOOL pending = !done;
    [doneLock unlock];
    if (pending) {
      [sDelegate forget:task];
      [task cancel];
      state.completion(AstryxUntrustedError(@"timeout", @"The request passed its total timeout", state.url));
    }
  });
}

@end
