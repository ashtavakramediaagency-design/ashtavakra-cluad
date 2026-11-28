var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// ../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/_internal/utils.mjs
// @__NO_SIDE_EFFECTS__
function createNotImplementedError(name) {
  return new Error(`[unenv] ${name} is not implemented yet!`);
}
__name(createNotImplementedError, "createNotImplementedError");
// @__NO_SIDE_EFFECTS__
function notImplemented(name) {
  const fn = /* @__PURE__ */ __name(() => {
    throw /* @__PURE__ */ createNotImplementedError(name);
  }, "fn");
  return Object.assign(fn, { __unenv__: true });
}
__name(notImplemented, "notImplemented");
// @__NO_SIDE_EFFECTS__
function notImplementedClass(name) {
  return class {
    __unenv__ = true;
    constructor() {
      throw new Error(`[unenv] ${name} is not implemented yet!`);
    }
  };
}
__name(notImplementedClass, "notImplementedClass");

// ../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/node/internal/perf_hooks/performance.mjs
var _timeOrigin = globalThis.performance?.timeOrigin ?? Date.now();
var _performanceNow = globalThis.performance?.now ? globalThis.performance.now.bind(globalThis.performance) : () => Date.now() - _timeOrigin;
var nodeTiming = {
  name: "node",
  entryType: "node",
  startTime: 0,
  duration: 0,
  nodeStart: 0,
  v8Start: 0,
  bootstrapComplete: 0,
  environment: 0,
  loopStart: 0,
  loopExit: 0,
  idleTime: 0,
  uvMetricsInfo: {
    loopCount: 0,
    events: 0,
    eventsWaiting: 0
  },
  detail: void 0,
  toJSON() {
    return this;
  }
};
var PerformanceEntry = class {
  static {
    __name(this, "PerformanceEntry");
  }
  __unenv__ = true;
  detail;
  entryType = "event";
  name;
  startTime;
  constructor(name, options) {
    this.name = name;
    this.startTime = options?.startTime || _performanceNow();
    this.detail = options?.detail;
  }
  get duration() {
    return _performanceNow() - this.startTime;
  }
  toJSON() {
    return {
      name: this.name,
      entryType: this.entryType,
      startTime: this.startTime,
      duration: this.duration,
      detail: this.detail
    };
  }
};
var PerformanceMark = class PerformanceMark2 extends PerformanceEntry {
  static {
    __name(this, "PerformanceMark");
  }
  entryType = "mark";
  constructor() {
    super(...arguments);
  }
  get duration() {
    return 0;
  }
};
var PerformanceMeasure = class extends PerformanceEntry {
  static {
    __name(this, "PerformanceMeasure");
  }
  entryType = "measure";
};
var PerformanceResourceTiming = class extends PerformanceEntry {
  static {
    __name(this, "PerformanceResourceTiming");
  }
  entryType = "resource";
  serverTiming = [];
  connectEnd = 0;
  connectStart = 0;
  decodedBodySize = 0;
  domainLookupEnd = 0;
  domainLookupStart = 0;
  encodedBodySize = 0;
  fetchStart = 0;
  initiatorType = "";
  name = "";
  nextHopProtocol = "";
  redirectEnd = 0;
  redirectStart = 0;
  requestStart = 0;
  responseEnd = 0;
  responseStart = 0;
  secureConnectionStart = 0;
  startTime = 0;
  transferSize = 0;
  workerStart = 0;
  responseStatus = 0;
};
var PerformanceObserverEntryList = class {
  static {
    __name(this, "PerformanceObserverEntryList");
  }
  __unenv__ = true;
  getEntries() {
    return [];
  }
  getEntriesByName(_name, _type) {
    return [];
  }
  getEntriesByType(type) {
    return [];
  }
};
var Performance = class {
  static {
    __name(this, "Performance");
  }
  __unenv__ = true;
  timeOrigin = _timeOrigin;
  eventCounts = /* @__PURE__ */ new Map();
  _entries = [];
  _resourceTimingBufferSize = 0;
  navigation = void 0;
  timing = void 0;
  timerify(_fn, _options) {
    throw createNotImplementedError("Performance.timerify");
  }
  get nodeTiming() {
    return nodeTiming;
  }
  eventLoopUtilization() {
    return {};
  }
  markResourceTiming() {
    return new PerformanceResourceTiming("");
  }
  onresourcetimingbufferfull = null;
  now() {
    if (this.timeOrigin === _timeOrigin) {
      return _performanceNow();
    }
    return Date.now() - this.timeOrigin;
  }
  clearMarks(markName) {
    this._entries = markName ? this._entries.filter((e) => e.name !== markName) : this._entries.filter((e) => e.entryType !== "mark");
  }
  clearMeasures(measureName) {
    this._entries = measureName ? this._entries.filter((e) => e.name !== measureName) : this._entries.filter((e) => e.entryType !== "measure");
  }
  clearResourceTimings() {
    this._entries = this._entries.filter((e) => e.entryType !== "resource" || e.entryType !== "navigation");
  }
  getEntries() {
    return this._entries;
  }
  getEntriesByName(name, type) {
    return this._entries.filter((e) => e.name === name && (!type || e.entryType === type));
  }
  getEntriesByType(type) {
    return this._entries.filter((e) => e.entryType === type);
  }
  mark(name, options) {
    const entry = new PerformanceMark(name, options);
    this._entries.push(entry);
    return entry;
  }
  measure(measureName, startOrMeasureOptions, endMark) {
    let start;
    let end;
    if (typeof startOrMeasureOptions === "string") {
      start = this.getEntriesByName(startOrMeasureOptions, "mark")[0]?.startTime;
      end = this.getEntriesByName(endMark, "mark")[0]?.startTime;
    } else {
      start = Number.parseFloat(startOrMeasureOptions?.start) || this.now();
      end = Number.parseFloat(startOrMeasureOptions?.end) || this.now();
    }
    const entry = new PerformanceMeasure(measureName, {
      startTime: start,
      detail: {
        start,
        end
      }
    });
    this._entries.push(entry);
    return entry;
  }
  setResourceTimingBufferSize(maxSize) {
    this._resourceTimingBufferSize = maxSize;
  }
  addEventListener(type, listener, options) {
    throw createNotImplementedError("Performance.addEventListener");
  }
  removeEventListener(type, listener, options) {
    throw createNotImplementedError("Performance.removeEventListener");
  }
  dispatchEvent(event) {
    throw createNotImplementedError("Performance.dispatchEvent");
  }
  toJSON() {
    return this;
  }
};
var PerformanceObserver = class {
  static {
    __name(this, "PerformanceObserver");
  }
  __unenv__ = true;
  static supportedEntryTypes = [];
  _callback = null;
  constructor(callback) {
    this._callback = callback;
  }
  takeRecords() {
    return [];
  }
  disconnect() {
    throw createNotImplementedError("PerformanceObserver.disconnect");
  }
  observe(options) {
    throw createNotImplementedError("PerformanceObserver.observe");
  }
  bind(fn) {
    return fn;
  }
  runInAsyncScope(fn, thisArg, ...args) {
    return fn.call(thisArg, ...args);
  }
  asyncId() {
    return 0;
  }
  triggerAsyncId() {
    return 0;
  }
  emitDestroy() {
    return this;
  }
};
var performance = globalThis.performance && "addEventListener" in globalThis.performance ? globalThis.performance : new Performance();

// ../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/@cloudflare/unenv-preset/dist/runtime/polyfill/performance.mjs
if (!("__unenv__" in performance)) {
  const proto = Performance.prototype;
  for (const key of Object.getOwnPropertyNames(proto)) {
    if (key !== "constructor" && !(key in performance)) {
      const desc = Object.getOwnPropertyDescriptor(proto, key);
      if (desc) {
        Object.defineProperty(performance, key, desc);
      }
    }
  }
}
globalThis.performance = performance;
globalThis.Performance = Performance;
globalThis.PerformanceEntry = PerformanceEntry;
globalThis.PerformanceMark = PerformanceMark;
globalThis.PerformanceMeasure = PerformanceMeasure;
globalThis.PerformanceObserver = PerformanceObserver;
globalThis.PerformanceObserverEntryList = PerformanceObserverEntryList;
globalThis.PerformanceResourceTiming = PerformanceResourceTiming;

// ../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/node/console.mjs
import { Writable } from "node:stream";

// ../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/mock/noop.mjs
var noop_default = Object.assign(() => {
}, { __unenv__: true });

// ../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/node/console.mjs
var _console = globalThis.console;
var _ignoreErrors = true;
var _stderr = new Writable();
var _stdout = new Writable();
var log = _console?.log ?? noop_default;
var info = _console?.info ?? log;
var trace = _console?.trace ?? info;
var debug = _console?.debug ?? log;
var table = _console?.table ?? log;
var error = _console?.error ?? log;
var warn = _console?.warn ?? error;
var createTask = _console?.createTask ?? /* @__PURE__ */ notImplemented("console.createTask");
var clear = _console?.clear ?? noop_default;
var count = _console?.count ?? noop_default;
var countReset = _console?.countReset ?? noop_default;
var dir = _console?.dir ?? noop_default;
var dirxml = _console?.dirxml ?? noop_default;
var group = _console?.group ?? noop_default;
var groupEnd = _console?.groupEnd ?? noop_default;
var groupCollapsed = _console?.groupCollapsed ?? noop_default;
var profile = _console?.profile ?? noop_default;
var profileEnd = _console?.profileEnd ?? noop_default;
var time = _console?.time ?? noop_default;
var timeEnd = _console?.timeEnd ?? noop_default;
var timeLog = _console?.timeLog ?? noop_default;
var timeStamp = _console?.timeStamp ?? noop_default;
var Console = _console?.Console ?? /* @__PURE__ */ notImplementedClass("console.Console");
var _times = /* @__PURE__ */ new Map();
var _stdoutErrorHandler = noop_default;
var _stderrErrorHandler = noop_default;

// ../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/@cloudflare/unenv-preset/dist/runtime/node/console.mjs
var workerdConsole = globalThis["console"];
var {
  assert,
  clear: clear2,
  // @ts-expect-error undocumented public API
  context,
  count: count2,
  countReset: countReset2,
  // @ts-expect-error undocumented public API
  createTask: createTask2,
  debug: debug2,
  dir: dir2,
  dirxml: dirxml2,
  error: error2,
  group: group2,
  groupCollapsed: groupCollapsed2,
  groupEnd: groupEnd2,
  info: info2,
  log: log2,
  profile: profile2,
  profileEnd: profileEnd2,
  table: table2,
  time: time2,
  timeEnd: timeEnd2,
  timeLog: timeLog2,
  timeStamp: timeStamp2,
  trace: trace2,
  warn: warn2
} = workerdConsole;
Object.assign(workerdConsole, {
  Console,
  _ignoreErrors,
  _stderr,
  _stderrErrorHandler,
  _stdout,
  _stdoutErrorHandler,
  _times
});
var console_default = workerdConsole;

// ../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/wrangler/_virtual_unenv_global_polyfill-@cloudflare-unenv-preset-node-console
globalThis.console = console_default;

// ../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/node/internal/process/hrtime.mjs
var hrtime = /* @__PURE__ */ Object.assign(/* @__PURE__ */ __name(function hrtime2(startTime) {
  const now = Date.now();
  const seconds = Math.trunc(now / 1e3);
  const nanos = now % 1e3 * 1e6;
  if (startTime) {
    let diffSeconds = seconds - startTime[0];
    let diffNanos = nanos - startTime[0];
    if (diffNanos < 0) {
      diffSeconds = diffSeconds - 1;
      diffNanos = 1e9 + diffNanos;
    }
    return [diffSeconds, diffNanos];
  }
  return [seconds, nanos];
}, "hrtime"), { bigint: /* @__PURE__ */ __name(function bigint() {
  return BigInt(Date.now() * 1e6);
}, "bigint") });

// ../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/node/internal/process/process.mjs
import { EventEmitter } from "node:events";

// ../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/node/internal/tty/read-stream.mjs
var ReadStream = class {
  static {
    __name(this, "ReadStream");
  }
  fd;
  isRaw = false;
  isTTY = false;
  constructor(fd) {
    this.fd = fd;
  }
  setRawMode(mode) {
    this.isRaw = mode;
    return this;
  }
};

// ../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/node/internal/tty/write-stream.mjs
var WriteStream = class {
  static {
    __name(this, "WriteStream");
  }
  fd;
  columns = 80;
  rows = 24;
  isTTY = false;
  constructor(fd) {
    this.fd = fd;
  }
  clearLine(dir4, callback) {
    callback && callback();
    return false;
  }
  clearScreenDown(callback) {
    callback && callback();
    return false;
  }
  cursorTo(x, y, callback) {
    callback && typeof callback === "function" && callback();
    return false;
  }
  moveCursor(dx, dy, callback) {
    callback && callback();
    return false;
  }
  getColorDepth(env3) {
    return 1;
  }
  hasColors(count4, env3) {
    return false;
  }
  getWindowSize() {
    return [this.columns, this.rows];
  }
  write(str, encoding, cb) {
    if (str instanceof Uint8Array) {
      str = new TextDecoder().decode(str);
    }
    try {
      console.log(str);
    } catch {
    }
    cb && typeof cb === "function" && cb();
    return false;
  }
};

// ../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/node/internal/process/node-version.mjs
var NODE_VERSION = "22.14.0";

// ../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/node/internal/process/process.mjs
var Process = class _Process extends EventEmitter {
  static {
    __name(this, "Process");
  }
  env;
  hrtime;
  nextTick;
  constructor(impl) {
    super();
    this.env = impl.env;
    this.hrtime = impl.hrtime;
    this.nextTick = impl.nextTick;
    for (const prop of [...Object.getOwnPropertyNames(_Process.prototype), ...Object.getOwnPropertyNames(EventEmitter.prototype)]) {
      const value = this[prop];
      if (typeof value === "function") {
        this[prop] = value.bind(this);
      }
    }
  }
  // --- event emitter ---
  emitWarning(warning, type, code) {
    console.warn(`${code ? `[${code}] ` : ""}${type ? `${type}: ` : ""}${warning}`);
  }
  emit(...args) {
    return super.emit(...args);
  }
  listeners(eventName) {
    return super.listeners(eventName);
  }
  // --- stdio (lazy initializers) ---
  #stdin;
  #stdout;
  #stderr;
  get stdin() {
    return this.#stdin ??= new ReadStream(0);
  }
  get stdout() {
    return this.#stdout ??= new WriteStream(1);
  }
  get stderr() {
    return this.#stderr ??= new WriteStream(2);
  }
  // --- cwd ---
  #cwd = "/";
  chdir(cwd3) {
    this.#cwd = cwd3;
  }
  cwd() {
    return this.#cwd;
  }
  // --- dummy props and getters ---
  arch = "";
  platform = "";
  argv = [];
  argv0 = "";
  execArgv = [];
  execPath = "";
  title = "";
  pid = 200;
  ppid = 100;
  get version() {
    return `v${NODE_VERSION}`;
  }
  get versions() {
    return { node: NODE_VERSION };
  }
  get allowedNodeEnvironmentFlags() {
    return /* @__PURE__ */ new Set();
  }
  get sourceMapsEnabled() {
    return false;
  }
  get debugPort() {
    return 0;
  }
  get throwDeprecation() {
    return false;
  }
  get traceDeprecation() {
    return false;
  }
  get features() {
    return {};
  }
  get release() {
    return {};
  }
  get connected() {
    return false;
  }
  get config() {
    return {};
  }
  get moduleLoadList() {
    return [];
  }
  constrainedMemory() {
    return 0;
  }
  availableMemory() {
    return 0;
  }
  uptime() {
    return 0;
  }
  resourceUsage() {
    return {};
  }
  // --- noop methods ---
  ref() {
  }
  unref() {
  }
  // --- unimplemented methods ---
  umask() {
    throw createNotImplementedError("process.umask");
  }
  getBuiltinModule() {
    return void 0;
  }
  getActiveResourcesInfo() {
    throw createNotImplementedError("process.getActiveResourcesInfo");
  }
  exit() {
    throw createNotImplementedError("process.exit");
  }
  reallyExit() {
    throw createNotImplementedError("process.reallyExit");
  }
  kill() {
    throw createNotImplementedError("process.kill");
  }
  abort() {
    throw createNotImplementedError("process.abort");
  }
  dlopen() {
    throw createNotImplementedError("process.dlopen");
  }
  setSourceMapsEnabled() {
    throw createNotImplementedError("process.setSourceMapsEnabled");
  }
  loadEnvFile() {
    throw createNotImplementedError("process.loadEnvFile");
  }
  disconnect() {
    throw createNotImplementedError("process.disconnect");
  }
  cpuUsage() {
    throw createNotImplementedError("process.cpuUsage");
  }
  setUncaughtExceptionCaptureCallback() {
    throw createNotImplementedError("process.setUncaughtExceptionCaptureCallback");
  }
  hasUncaughtExceptionCaptureCallback() {
    throw createNotImplementedError("process.hasUncaughtExceptionCaptureCallback");
  }
  initgroups() {
    throw createNotImplementedError("process.initgroups");
  }
  openStdin() {
    throw createNotImplementedError("process.openStdin");
  }
  assert() {
    throw createNotImplementedError("process.assert");
  }
  binding() {
    throw createNotImplementedError("process.binding");
  }
  // --- attached interfaces ---
  permission = { has: /* @__PURE__ */ notImplemented("process.permission.has") };
  report = {
    directory: "",
    filename: "",
    signal: "SIGUSR2",
    compact: false,
    reportOnFatalError: false,
    reportOnSignal: false,
    reportOnUncaughtException: false,
    getReport: /* @__PURE__ */ notImplemented("process.report.getReport"),
    writeReport: /* @__PURE__ */ notImplemented("process.report.writeReport")
  };
  finalization = {
    register: /* @__PURE__ */ notImplemented("process.finalization.register"),
    unregister: /* @__PURE__ */ notImplemented("process.finalization.unregister"),
    registerBeforeExit: /* @__PURE__ */ notImplemented("process.finalization.registerBeforeExit")
  };
  memoryUsage = Object.assign(() => ({
    arrayBuffers: 0,
    rss: 0,
    external: 0,
    heapTotal: 0,
    heapUsed: 0
  }), { rss: /* @__PURE__ */ __name(() => 0, "rss") });
  // --- undefined props ---
  mainModule = void 0;
  domain = void 0;
  // optional
  send = void 0;
  exitCode = void 0;
  channel = void 0;
  getegid = void 0;
  geteuid = void 0;
  getgid = void 0;
  getgroups = void 0;
  getuid = void 0;
  setegid = void 0;
  seteuid = void 0;
  setgid = void 0;
  setgroups = void 0;
  setuid = void 0;
  // internals
  _events = void 0;
  _eventsCount = void 0;
  _exiting = void 0;
  _maxListeners = void 0;
  _debugEnd = void 0;
  _debugProcess = void 0;
  _fatalException = void 0;
  _getActiveHandles = void 0;
  _getActiveRequests = void 0;
  _kill = void 0;
  _preload_modules = void 0;
  _rawDebug = void 0;
  _startProfilerIdleNotifier = void 0;
  _stopProfilerIdleNotifier = void 0;
  _tickCallback = void 0;
  _disconnect = void 0;
  _handleQueue = void 0;
  _pendingMessage = void 0;
  _channel = void 0;
  _send = void 0;
  _linkedBinding = void 0;
};

// ../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/@cloudflare/unenv-preset/dist/runtime/node/process.mjs
var globalProcess = globalThis["process"];
var getBuiltinModule = globalProcess.getBuiltinModule;
var workerdProcess = getBuiltinModule("node:process");
var unenvProcess = new Process({
  env: globalProcess.env,
  hrtime,
  // `nextTick` is available from workerd process v1
  nextTick: workerdProcess.nextTick
});
var { exit, features, platform } = workerdProcess;
var {
  _channel,
  _debugEnd,
  _debugProcess,
  _disconnect,
  _events,
  _eventsCount,
  _exiting,
  _fatalException,
  _getActiveHandles,
  _getActiveRequests,
  _handleQueue,
  _kill,
  _linkedBinding,
  _maxListeners,
  _pendingMessage,
  _preload_modules,
  _rawDebug,
  _send,
  _startProfilerIdleNotifier,
  _stopProfilerIdleNotifier,
  _tickCallback,
  abort,
  addListener,
  allowedNodeEnvironmentFlags,
  arch,
  argv,
  argv0,
  assert: assert2,
  availableMemory,
  binding,
  channel,
  chdir,
  config,
  connected,
  constrainedMemory,
  cpuUsage,
  cwd,
  debugPort,
  disconnect,
  dlopen,
  domain,
  emit,
  emitWarning,
  env,
  eventNames,
  execArgv,
  execPath,
  exitCode,
  finalization,
  getActiveResourcesInfo,
  getegid,
  geteuid,
  getgid,
  getgroups,
  getMaxListeners,
  getuid,
  hasUncaughtExceptionCaptureCallback,
  hrtime: hrtime3,
  initgroups,
  kill,
  listenerCount,
  listeners,
  loadEnvFile,
  mainModule,
  memoryUsage,
  moduleLoadList,
  nextTick,
  off,
  on,
  once,
  openStdin,
  permission,
  pid,
  ppid,
  prependListener,
  prependOnceListener,
  rawListeners,
  reallyExit,
  ref,
  release,
  removeAllListeners,
  removeListener,
  report,
  resourceUsage,
  send,
  setegid,
  seteuid,
  setgid,
  setgroups,
  setMaxListeners,
  setSourceMapsEnabled,
  setuid,
  setUncaughtExceptionCaptureCallback,
  sourceMapsEnabled,
  stderr,
  stdin,
  stdout,
  throwDeprecation,
  title,
  traceDeprecation,
  umask,
  unref,
  uptime,
  version,
  versions
} = unenvProcess;
var _process = {
  abort,
  addListener,
  allowedNodeEnvironmentFlags,
  hasUncaughtExceptionCaptureCallback,
  setUncaughtExceptionCaptureCallback,
  loadEnvFile,
  sourceMapsEnabled,
  arch,
  argv,
  argv0,
  chdir,
  config,
  connected,
  constrainedMemory,
  availableMemory,
  cpuUsage,
  cwd,
  debugPort,
  dlopen,
  disconnect,
  emit,
  emitWarning,
  env,
  eventNames,
  execArgv,
  execPath,
  exit,
  finalization,
  features,
  getBuiltinModule,
  getActiveResourcesInfo,
  getMaxListeners,
  hrtime: hrtime3,
  kill,
  listeners,
  listenerCount,
  memoryUsage,
  nextTick,
  on,
  off,
  once,
  pid,
  platform,
  ppid,
  prependListener,
  prependOnceListener,
  rawListeners,
  release,
  removeAllListeners,
  removeListener,
  report,
  resourceUsage,
  setMaxListeners,
  setSourceMapsEnabled,
  stderr,
  stdin,
  stdout,
  title,
  throwDeprecation,
  traceDeprecation,
  umask,
  uptime,
  version,
  versions,
  // @ts-expect-error old API
  domain,
  initgroups,
  moduleLoadList,
  reallyExit,
  openStdin,
  assert: assert2,
  binding,
  send,
  exitCode,
  channel,
  getegid,
  geteuid,
  getgid,
  getgroups,
  getuid,
  setegid,
  seteuid,
  setgid,
  setgroups,
  setuid,
  permission,
  mainModule,
  _events,
  _eventsCount,
  _exiting,
  _maxListeners,
  _debugEnd,
  _debugProcess,
  _fatalException,
  _getActiveHandles,
  _getActiveRequests,
  _kill,
  _preload_modules,
  _rawDebug,
  _startProfilerIdleNotifier,
  _stopProfilerIdleNotifier,
  _tickCallback,
  _disconnect,
  _handleQueue,
  _pendingMessage,
  _channel,
  _send,
  _linkedBinding
};
var process_default = _process;

// ../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/wrangler/_virtual_unenv_global_polyfill-@cloudflare-unenv-preset-node-process
globalThis.process = process_default;

// .wrangler/tmp/pages-E664Ut/functionsWorker-0.6446857333934184.mjs
import { Writable as Writable2 } from "node:stream";
import { EventEmitter as EventEmitter2 } from "node:events";
import libDefault from "crypto";
var __create = Object.create;
var __defProp2 = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __name2 = /* @__PURE__ */ __name((target, value) => __defProp2(target, "name", { value, configurable: true }), "__name");
var __esm = /* @__PURE__ */ __name((fn, res, err) => /* @__PURE__ */ __name(function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
}, "__init"), "__esm");
var __commonJS = /* @__PURE__ */ __name((cb, mod) => /* @__PURE__ */ __name(function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
}, "__require"), "__commonJS");
var __copyProps = /* @__PURE__ */ __name((to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp2(to, key, { get: /* @__PURE__ */ __name(() => from[key], "get"), enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
}, "__copyProps");
var __toESM = /* @__PURE__ */ __name((mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp2(target, "default", { value: mod, enumerable: true }) : target,
  mod
)), "__toESM");
// @__NO_SIDE_EFFECTS__
function createNotImplementedError2(name) {
  return new Error(`[unenv] ${name} is not implemented yet!`);
}
__name(createNotImplementedError2, "createNotImplementedError");
// @__NO_SIDE_EFFECTS__
function notImplemented2(name) {
  const fn = /* @__PURE__ */ __name2(() => {
    throw /* @__PURE__ */ createNotImplementedError2(name);
  }, "fn");
  return Object.assign(fn, { __unenv__: true });
}
__name(notImplemented2, "notImplemented");
// @__NO_SIDE_EFFECTS__
function notImplementedClass2(name) {
  return class {
    __unenv__ = true;
    constructor() {
      throw new Error(`[unenv] ${name} is not implemented yet!`);
    }
  };
}
__name(notImplementedClass2, "notImplementedClass");
var init_utils = __esm({
  "../../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/_internal/utils.mjs"() {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    __name2(createNotImplementedError2, "createNotImplementedError");
    __name2(notImplemented2, "notImplemented");
    __name2(notImplementedClass2, "notImplementedClass");
  }
});
var _timeOrigin2;
var _performanceNow2;
var nodeTiming2;
var PerformanceEntry2;
var PerformanceMark3;
var PerformanceMeasure2;
var PerformanceResourceTiming2;
var PerformanceObserverEntryList2;
var Performance2;
var PerformanceObserver2;
var performance2;
var init_performance = __esm({
  "../../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/node/internal/perf_hooks/performance.mjs"() {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    init_utils();
    _timeOrigin2 = globalThis.performance?.timeOrigin ?? Date.now();
    _performanceNow2 = globalThis.performance?.now ? globalThis.performance.now.bind(globalThis.performance) : () => Date.now() - _timeOrigin2;
    nodeTiming2 = {
      name: "node",
      entryType: "node",
      startTime: 0,
      duration: 0,
      nodeStart: 0,
      v8Start: 0,
      bootstrapComplete: 0,
      environment: 0,
      loopStart: 0,
      loopExit: 0,
      idleTime: 0,
      uvMetricsInfo: {
        loopCount: 0,
        events: 0,
        eventsWaiting: 0
      },
      detail: void 0,
      toJSON() {
        return this;
      }
    };
    PerformanceEntry2 = class {
      static {
        __name(this, "PerformanceEntry");
      }
      static {
        __name2(this, "PerformanceEntry");
      }
      __unenv__ = true;
      detail;
      entryType = "event";
      name;
      startTime;
      constructor(name, options) {
        this.name = name;
        this.startTime = options?.startTime || _performanceNow2();
        this.detail = options?.detail;
      }
      get duration() {
        return _performanceNow2() - this.startTime;
      }
      toJSON() {
        return {
          name: this.name,
          entryType: this.entryType,
          startTime: this.startTime,
          duration: this.duration,
          detail: this.detail
        };
      }
    };
    PerformanceMark3 = class PerformanceMark2 extends PerformanceEntry2 {
      static {
        __name(this, "PerformanceMark2");
      }
      static {
        __name2(this, "PerformanceMark");
      }
      entryType = "mark";
      constructor() {
        super(...arguments);
      }
      get duration() {
        return 0;
      }
    };
    PerformanceMeasure2 = class extends PerformanceEntry2 {
      static {
        __name(this, "PerformanceMeasure");
      }
      static {
        __name2(this, "PerformanceMeasure");
      }
      entryType = "measure";
    };
    PerformanceResourceTiming2 = class extends PerformanceEntry2 {
      static {
        __name(this, "PerformanceResourceTiming");
      }
      static {
        __name2(this, "PerformanceResourceTiming");
      }
      entryType = "resource";
      serverTiming = [];
      connectEnd = 0;
      connectStart = 0;
      decodedBodySize = 0;
      domainLookupEnd = 0;
      domainLookupStart = 0;
      encodedBodySize = 0;
      fetchStart = 0;
      initiatorType = "";
      name = "";
      nextHopProtocol = "";
      redirectEnd = 0;
      redirectStart = 0;
      requestStart = 0;
      responseEnd = 0;
      responseStart = 0;
      secureConnectionStart = 0;
      startTime = 0;
      transferSize = 0;
      workerStart = 0;
      responseStatus = 0;
    };
    PerformanceObserverEntryList2 = class {
      static {
        __name(this, "PerformanceObserverEntryList");
      }
      static {
        __name2(this, "PerformanceObserverEntryList");
      }
      __unenv__ = true;
      getEntries() {
        return [];
      }
      getEntriesByName(_name, _type) {
        return [];
      }
      getEntriesByType(type) {
        return [];
      }
    };
    Performance2 = class {
      static {
        __name(this, "Performance");
      }
      static {
        __name2(this, "Performance");
      }
      __unenv__ = true;
      timeOrigin = _timeOrigin2;
      eventCounts = /* @__PURE__ */ new Map();
      _entries = [];
      _resourceTimingBufferSize = 0;
      navigation = void 0;
      timing = void 0;
      timerify(_fn, _options) {
        throw /* @__PURE__ */ createNotImplementedError2("Performance.timerify");
      }
      get nodeTiming() {
        return nodeTiming2;
      }
      eventLoopUtilization() {
        return {};
      }
      markResourceTiming() {
        return new PerformanceResourceTiming2("");
      }
      onresourcetimingbufferfull = null;
      now() {
        if (this.timeOrigin === _timeOrigin2) {
          return _performanceNow2();
        }
        return Date.now() - this.timeOrigin;
      }
      clearMarks(markName) {
        this._entries = markName ? this._entries.filter((e) => e.name !== markName) : this._entries.filter((e) => e.entryType !== "mark");
      }
      clearMeasures(measureName) {
        this._entries = measureName ? this._entries.filter((e) => e.name !== measureName) : this._entries.filter((e) => e.entryType !== "measure");
      }
      clearResourceTimings() {
        this._entries = this._entries.filter((e) => e.entryType !== "resource" || e.entryType !== "navigation");
      }
      getEntries() {
        return this._entries;
      }
      getEntriesByName(name, type) {
        return this._entries.filter((e) => e.name === name && (!type || e.entryType === type));
      }
      getEntriesByType(type) {
        return this._entries.filter((e) => e.entryType === type);
      }
      mark(name, options) {
        const entry = new PerformanceMark3(name, options);
        this._entries.push(entry);
        return entry;
      }
      measure(measureName, startOrMeasureOptions, endMark) {
        let start;
        let end;
        if (typeof startOrMeasureOptions === "string") {
          start = this.getEntriesByName(startOrMeasureOptions, "mark")[0]?.startTime;
          end = this.getEntriesByName(endMark, "mark")[0]?.startTime;
        } else {
          start = Number.parseFloat(startOrMeasureOptions?.start) || this.now();
          end = Number.parseFloat(startOrMeasureOptions?.end) || this.now();
        }
        const entry = new PerformanceMeasure2(measureName, {
          startTime: start,
          detail: {
            start,
            end
          }
        });
        this._entries.push(entry);
        return entry;
      }
      setResourceTimingBufferSize(maxSize) {
        this._resourceTimingBufferSize = maxSize;
      }
      addEventListener(type, listener, options) {
        throw /* @__PURE__ */ createNotImplementedError2("Performance.addEventListener");
      }
      removeEventListener(type, listener, options) {
        throw /* @__PURE__ */ createNotImplementedError2("Performance.removeEventListener");
      }
      dispatchEvent(event) {
        throw /* @__PURE__ */ createNotImplementedError2("Performance.dispatchEvent");
      }
      toJSON() {
        return this;
      }
    };
    PerformanceObserver2 = class {
      static {
        __name(this, "PerformanceObserver");
      }
      static {
        __name2(this, "PerformanceObserver");
      }
      __unenv__ = true;
      static supportedEntryTypes = [];
      _callback = null;
      constructor(callback) {
        this._callback = callback;
      }
      takeRecords() {
        return [];
      }
      disconnect() {
        throw /* @__PURE__ */ createNotImplementedError2("PerformanceObserver.disconnect");
      }
      observe(options) {
        throw /* @__PURE__ */ createNotImplementedError2("PerformanceObserver.observe");
      }
      bind(fn) {
        return fn;
      }
      runInAsyncScope(fn, thisArg, ...args) {
        return fn.call(thisArg, ...args);
      }
      asyncId() {
        return 0;
      }
      triggerAsyncId() {
        return 0;
      }
      emitDestroy() {
        return this;
      }
    };
    performance2 = globalThis.performance && "addEventListener" in globalThis.performance ? globalThis.performance : new Performance2();
  }
});
var init_perf_hooks = __esm({
  "../../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/node/perf_hooks.mjs"() {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    init_performance();
  }
});
var init_performance2 = __esm({
  "../../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/@cloudflare/unenv-preset/dist/runtime/polyfill/performance.mjs"() {
    init_perf_hooks();
    if (!("__unenv__" in performance2)) {
      const proto = Performance2.prototype;
      for (const key of Object.getOwnPropertyNames(proto)) {
        if (key !== "constructor" && !(key in performance2)) {
          const desc = Object.getOwnPropertyDescriptor(proto, key);
          if (desc) {
            Object.defineProperty(performance2, key, desc);
          }
        }
      }
    }
    globalThis.performance = performance2;
    globalThis.Performance = Performance2;
    globalThis.PerformanceEntry = PerformanceEntry2;
    globalThis.PerformanceMark = PerformanceMark3;
    globalThis.PerformanceMeasure = PerformanceMeasure2;
    globalThis.PerformanceObserver = PerformanceObserver2;
    globalThis.PerformanceObserverEntryList = PerformanceObserverEntryList2;
    globalThis.PerformanceResourceTiming = PerformanceResourceTiming2;
  }
});
var noop_default2;
var init_noop = __esm({
  "../../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/mock/noop.mjs"() {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    noop_default2 = Object.assign(() => {
    }, { __unenv__: true });
  }
});
var _console2;
var _ignoreErrors2;
var _stderr2;
var _stdout2;
var log3;
var info3;
var trace3;
var debug3;
var table3;
var error3;
var warn3;
var createTask3;
var clear3;
var count3;
var countReset3;
var dir3;
var dirxml3;
var group3;
var groupEnd3;
var groupCollapsed3;
var profile3;
var profileEnd3;
var time3;
var timeEnd3;
var timeLog3;
var timeStamp3;
var Console2;
var _times2;
var _stdoutErrorHandler2;
var _stderrErrorHandler2;
var init_console = __esm({
  "../../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/node/console.mjs"() {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    init_noop();
    init_utils();
    _console2 = globalThis.console;
    _ignoreErrors2 = true;
    _stderr2 = new Writable2();
    _stdout2 = new Writable2();
    log3 = _console2?.log ?? noop_default2;
    info3 = _console2?.info ?? log3;
    trace3 = _console2?.trace ?? info3;
    debug3 = _console2?.debug ?? log3;
    table3 = _console2?.table ?? log3;
    error3 = _console2?.error ?? log3;
    warn3 = _console2?.warn ?? error3;
    createTask3 = _console2?.createTask ?? /* @__PURE__ */ notImplemented2("console.createTask");
    clear3 = _console2?.clear ?? noop_default2;
    count3 = _console2?.count ?? noop_default2;
    countReset3 = _console2?.countReset ?? noop_default2;
    dir3 = _console2?.dir ?? noop_default2;
    dirxml3 = _console2?.dirxml ?? noop_default2;
    group3 = _console2?.group ?? noop_default2;
    groupEnd3 = _console2?.groupEnd ?? noop_default2;
    groupCollapsed3 = _console2?.groupCollapsed ?? noop_default2;
    profile3 = _console2?.profile ?? noop_default2;
    profileEnd3 = _console2?.profileEnd ?? noop_default2;
    time3 = _console2?.time ?? noop_default2;
    timeEnd3 = _console2?.timeEnd ?? noop_default2;
    timeLog3 = _console2?.timeLog ?? noop_default2;
    timeStamp3 = _console2?.timeStamp ?? noop_default2;
    Console2 = _console2?.Console ?? /* @__PURE__ */ notImplementedClass2("console.Console");
    _times2 = /* @__PURE__ */ new Map();
    _stdoutErrorHandler2 = noop_default2;
    _stderrErrorHandler2 = noop_default2;
  }
});
var workerdConsole2;
var assert3;
var clear22;
var context2;
var count22;
var countReset22;
var createTask22;
var debug22;
var dir22;
var dirxml22;
var error22;
var group22;
var groupCollapsed22;
var groupEnd22;
var info22;
var log22;
var profile22;
var profileEnd22;
var table22;
var time22;
var timeEnd22;
var timeLog22;
var timeStamp22;
var trace22;
var warn22;
var console_default2;
var init_console2 = __esm({
  "../../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/@cloudflare/unenv-preset/dist/runtime/node/console.mjs"() {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    init_console();
    workerdConsole2 = globalThis["console"];
    ({
      assert: assert3,
      clear: clear22,
      context: (
        // @ts-expect-error undocumented public API
        context2
      ),
      count: count22,
      countReset: countReset22,
      createTask: (
        // @ts-expect-error undocumented public API
        createTask22
      ),
      debug: debug22,
      dir: dir22,
      dirxml: dirxml22,
      error: error22,
      group: group22,
      groupCollapsed: groupCollapsed22,
      groupEnd: groupEnd22,
      info: info22,
      log: log22,
      profile: profile22,
      profileEnd: profileEnd22,
      table: table22,
      time: time22,
      timeEnd: timeEnd22,
      timeLog: timeLog22,
      timeStamp: timeStamp22,
      trace: trace22,
      warn: warn22
    } = workerdConsole2);
    Object.assign(workerdConsole2, {
      Console: Console2,
      _ignoreErrors: _ignoreErrors2,
      _stderr: _stderr2,
      _stderrErrorHandler: _stderrErrorHandler2,
      _stdout: _stdout2,
      _stdoutErrorHandler: _stdoutErrorHandler2,
      _times: _times2
    });
    console_default2 = workerdConsole2;
  }
});
var init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console = __esm({
  "../../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/wrangler/_virtual_unenv_global_polyfill-@cloudflare-unenv-preset-node-console"() {
    init_console2();
    globalThis.console = console_default2;
  }
});
var hrtime4;
var init_hrtime = __esm({
  "../../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/node/internal/process/hrtime.mjs"() {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    hrtime4 = /* @__PURE__ */ Object.assign(/* @__PURE__ */ __name2(/* @__PURE__ */ __name(function hrtime22(startTime) {
      const now = Date.now();
      const seconds = Math.trunc(now / 1e3);
      const nanos = now % 1e3 * 1e6;
      if (startTime) {
        let diffSeconds = seconds - startTime[0];
        let diffNanos = nanos - startTime[0];
        if (diffNanos < 0) {
          diffSeconds = diffSeconds - 1;
          diffNanos = 1e9 + diffNanos;
        }
        return [diffSeconds, diffNanos];
      }
      return [seconds, nanos];
    }, "hrtime2"), "hrtime"), { bigint: /* @__PURE__ */ __name2(/* @__PURE__ */ __name(function bigint2() {
      return BigInt(Date.now() * 1e6);
    }, "bigint"), "bigint") });
  }
});
var ReadStream2;
var init_read_stream = __esm({
  "../../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/node/internal/tty/read-stream.mjs"() {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    ReadStream2 = class {
      static {
        __name(this, "ReadStream");
      }
      static {
        __name2(this, "ReadStream");
      }
      fd;
      isRaw = false;
      isTTY = false;
      constructor(fd) {
        this.fd = fd;
      }
      setRawMode(mode) {
        this.isRaw = mode;
        return this;
      }
    };
  }
});
var WriteStream2;
var init_write_stream = __esm({
  "../../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/node/internal/tty/write-stream.mjs"() {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    WriteStream2 = class {
      static {
        __name(this, "WriteStream");
      }
      static {
        __name2(this, "WriteStream");
      }
      fd;
      columns = 80;
      rows = 24;
      isTTY = false;
      constructor(fd) {
        this.fd = fd;
      }
      clearLine(dir32, callback) {
        callback && callback();
        return false;
      }
      clearScreenDown(callback) {
        callback && callback();
        return false;
      }
      cursorTo(x, y, callback) {
        callback && typeof callback === "function" && callback();
        return false;
      }
      moveCursor(dx, dy, callback) {
        callback && callback();
        return false;
      }
      getColorDepth(env22) {
        return 1;
      }
      hasColors(count32, env22) {
        return false;
      }
      getWindowSize() {
        return [this.columns, this.rows];
      }
      write(str, encoding, cb) {
        if (str instanceof Uint8Array) {
          str = new TextDecoder().decode(str);
        }
        try {
          console.log(str);
        } catch {
        }
        cb && typeof cb === "function" && cb();
        return false;
      }
    };
  }
});
var init_tty = __esm({
  "../../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/node/tty.mjs"() {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    init_read_stream();
    init_write_stream();
  }
});
var NODE_VERSION2;
var init_node_version = __esm({
  "../../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/node/internal/process/node-version.mjs"() {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    NODE_VERSION2 = "22.14.0";
  }
});
var Process2;
var init_process = __esm({
  "../../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/unenv/dist/runtime/node/internal/process/process.mjs"() {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    init_tty();
    init_utils();
    init_node_version();
    Process2 = class _Process extends EventEmitter2 {
      static {
        __name(this, "_Process");
      }
      static {
        __name2(this, "Process");
      }
      env;
      hrtime;
      nextTick;
      constructor(impl) {
        super();
        this.env = impl.env;
        this.hrtime = impl.hrtime;
        this.nextTick = impl.nextTick;
        for (const prop of [...Object.getOwnPropertyNames(_Process.prototype), ...Object.getOwnPropertyNames(EventEmitter2.prototype)]) {
          const value = this[prop];
          if (typeof value === "function") {
            this[prop] = value.bind(this);
          }
        }
      }
      // --- event emitter ---
      emitWarning(warning, type, code) {
        console.warn(`${code ? `[${code}] ` : ""}${type ? `${type}: ` : ""}${warning}`);
      }
      emit(...args) {
        return super.emit(...args);
      }
      listeners(eventName) {
        return super.listeners(eventName);
      }
      // --- stdio (lazy initializers) ---
      #stdin;
      #stdout;
      #stderr;
      get stdin() {
        return this.#stdin ??= new ReadStream2(0);
      }
      get stdout() {
        return this.#stdout ??= new WriteStream2(1);
      }
      get stderr() {
        return this.#stderr ??= new WriteStream2(2);
      }
      // --- cwd ---
      #cwd = "/";
      chdir(cwd22) {
        this.#cwd = cwd22;
      }
      cwd() {
        return this.#cwd;
      }
      // --- dummy props and getters ---
      arch = "";
      platform = "";
      argv = [];
      argv0 = "";
      execArgv = [];
      execPath = "";
      title = "";
      pid = 200;
      ppid = 100;
      get version() {
        return `v${NODE_VERSION2}`;
      }
      get versions() {
        return { node: NODE_VERSION2 };
      }
      get allowedNodeEnvironmentFlags() {
        return /* @__PURE__ */ new Set();
      }
      get sourceMapsEnabled() {
        return false;
      }
      get debugPort() {
        return 0;
      }
      get throwDeprecation() {
        return false;
      }
      get traceDeprecation() {
        return false;
      }
      get features() {
        return {};
      }
      get release() {
        return {};
      }
      get connected() {
        return false;
      }
      get config() {
        return {};
      }
      get moduleLoadList() {
        return [];
      }
      constrainedMemory() {
        return 0;
      }
      availableMemory() {
        return 0;
      }
      uptime() {
        return 0;
      }
      resourceUsage() {
        return {};
      }
      // --- noop methods ---
      ref() {
      }
      unref() {
      }
      // --- unimplemented methods ---
      umask() {
        throw /* @__PURE__ */ createNotImplementedError2("process.umask");
      }
      getBuiltinModule() {
        return void 0;
      }
      getActiveResourcesInfo() {
        throw /* @__PURE__ */ createNotImplementedError2("process.getActiveResourcesInfo");
      }
      exit() {
        throw /* @__PURE__ */ createNotImplementedError2("process.exit");
      }
      reallyExit() {
        throw /* @__PURE__ */ createNotImplementedError2("process.reallyExit");
      }
      kill() {
        throw /* @__PURE__ */ createNotImplementedError2("process.kill");
      }
      abort() {
        throw /* @__PURE__ */ createNotImplementedError2("process.abort");
      }
      dlopen() {
        throw /* @__PURE__ */ createNotImplementedError2("process.dlopen");
      }
      setSourceMapsEnabled() {
        throw /* @__PURE__ */ createNotImplementedError2("process.setSourceMapsEnabled");
      }
      loadEnvFile() {
        throw /* @__PURE__ */ createNotImplementedError2("process.loadEnvFile");
      }
      disconnect() {
        throw /* @__PURE__ */ createNotImplementedError2("process.disconnect");
      }
      cpuUsage() {
        throw /* @__PURE__ */ createNotImplementedError2("process.cpuUsage");
      }
      setUncaughtExceptionCaptureCallback() {
        throw /* @__PURE__ */ createNotImplementedError2("process.setUncaughtExceptionCaptureCallback");
      }
      hasUncaughtExceptionCaptureCallback() {
        throw /* @__PURE__ */ createNotImplementedError2("process.hasUncaughtExceptionCaptureCallback");
      }
      initgroups() {
        throw /* @__PURE__ */ createNotImplementedError2("process.initgroups");
      }
      openStdin() {
        throw /* @__PURE__ */ createNotImplementedError2("process.openStdin");
      }
      assert() {
        throw /* @__PURE__ */ createNotImplementedError2("process.assert");
      }
      binding() {
        throw /* @__PURE__ */ createNotImplementedError2("process.binding");
      }
      // --- attached interfaces ---
      permission = { has: /* @__PURE__ */ notImplemented2("process.permission.has") };
      report = {
        directory: "",
        filename: "",
        signal: "SIGUSR2",
        compact: false,
        reportOnFatalError: false,
        reportOnSignal: false,
        reportOnUncaughtException: false,
        getReport: /* @__PURE__ */ notImplemented2("process.report.getReport"),
        writeReport: /* @__PURE__ */ notImplemented2("process.report.writeReport")
      };
      finalization = {
        register: /* @__PURE__ */ notImplemented2("process.finalization.register"),
        unregister: /* @__PURE__ */ notImplemented2("process.finalization.unregister"),
        registerBeforeExit: /* @__PURE__ */ notImplemented2("process.finalization.registerBeforeExit")
      };
      memoryUsage = Object.assign(() => ({
        arrayBuffers: 0,
        rss: 0,
        external: 0,
        heapTotal: 0,
        heapUsed: 0
      }), { rss: /* @__PURE__ */ __name2(() => 0, "rss") });
      // --- undefined props ---
      mainModule = void 0;
      domain = void 0;
      // optional
      send = void 0;
      exitCode = void 0;
      channel = void 0;
      getegid = void 0;
      geteuid = void 0;
      getgid = void 0;
      getgroups = void 0;
      getuid = void 0;
      setegid = void 0;
      seteuid = void 0;
      setgid = void 0;
      setgroups = void 0;
      setuid = void 0;
      // internals
      _events = void 0;
      _eventsCount = void 0;
      _exiting = void 0;
      _maxListeners = void 0;
      _debugEnd = void 0;
      _debugProcess = void 0;
      _fatalException = void 0;
      _getActiveHandles = void 0;
      _getActiveRequests = void 0;
      _kill = void 0;
      _preload_modules = void 0;
      _rawDebug = void 0;
      _startProfilerIdleNotifier = void 0;
      _stopProfilerIdleNotifier = void 0;
      _tickCallback = void 0;
      _disconnect = void 0;
      _handleQueue = void 0;
      _pendingMessage = void 0;
      _channel = void 0;
      _send = void 0;
      _linkedBinding = void 0;
    };
  }
});
var globalProcess2;
var getBuiltinModule2;
var workerdProcess2;
var unenvProcess2;
var exit2;
var features2;
var platform2;
var _channel2;
var _debugEnd2;
var _debugProcess2;
var _disconnect2;
var _events2;
var _eventsCount2;
var _exiting2;
var _fatalException2;
var _getActiveHandles2;
var _getActiveRequests2;
var _handleQueue2;
var _kill2;
var _linkedBinding2;
var _maxListeners2;
var _pendingMessage2;
var _preload_modules2;
var _rawDebug2;
var _send2;
var _startProfilerIdleNotifier2;
var _stopProfilerIdleNotifier2;
var _tickCallback2;
var abort2;
var addListener2;
var allowedNodeEnvironmentFlags2;
var arch2;
var argv2;
var argv02;
var assert22;
var availableMemory2;
var binding2;
var channel2;
var chdir2;
var config2;
var connected2;
var constrainedMemory2;
var cpuUsage2;
var cwd2;
var debugPort2;
var disconnect2;
var dlopen2;
var domain2;
var emit2;
var emitWarning2;
var env2;
var eventNames2;
var execArgv2;
var execPath2;
var exitCode2;
var finalization2;
var getActiveResourcesInfo2;
var getegid2;
var geteuid2;
var getgid2;
var getgroups2;
var getMaxListeners2;
var getuid2;
var hasUncaughtExceptionCaptureCallback2;
var hrtime32;
var initgroups2;
var kill2;
var listenerCount2;
var listeners2;
var loadEnvFile2;
var mainModule2;
var memoryUsage2;
var moduleLoadList2;
var nextTick2;
var off2;
var on2;
var once2;
var openStdin2;
var permission2;
var pid2;
var ppid2;
var prependListener2;
var prependOnceListener2;
var rawListeners2;
var reallyExit2;
var ref2;
var release2;
var removeAllListeners2;
var removeListener2;
var report2;
var resourceUsage2;
var send2;
var setegid2;
var seteuid2;
var setgid2;
var setgroups2;
var setMaxListeners2;
var setSourceMapsEnabled2;
var setuid2;
var setUncaughtExceptionCaptureCallback2;
var sourceMapsEnabled2;
var stderr2;
var stdin2;
var stdout2;
var throwDeprecation2;
var title2;
var traceDeprecation2;
var umask2;
var unref2;
var uptime2;
var version2;
var versions2;
var _process2;
var process_default2;
var init_process2 = __esm({
  "../../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/@cloudflare/unenv-preset/dist/runtime/node/process.mjs"() {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    init_hrtime();
    init_process();
    globalProcess2 = globalThis["process"];
    getBuiltinModule2 = globalProcess2.getBuiltinModule;
    workerdProcess2 = getBuiltinModule2("node:process");
    unenvProcess2 = new Process2({
      env: globalProcess2.env,
      hrtime: hrtime4,
      // `nextTick` is available from workerd process v1
      nextTick: workerdProcess2.nextTick
    });
    ({ exit: exit2, features: features2, platform: platform2 } = workerdProcess2);
    ({
      _channel: _channel2,
      _debugEnd: _debugEnd2,
      _debugProcess: _debugProcess2,
      _disconnect: _disconnect2,
      _events: _events2,
      _eventsCount: _eventsCount2,
      _exiting: _exiting2,
      _fatalException: _fatalException2,
      _getActiveHandles: _getActiveHandles2,
      _getActiveRequests: _getActiveRequests2,
      _handleQueue: _handleQueue2,
      _kill: _kill2,
      _linkedBinding: _linkedBinding2,
      _maxListeners: _maxListeners2,
      _pendingMessage: _pendingMessage2,
      _preload_modules: _preload_modules2,
      _rawDebug: _rawDebug2,
      _send: _send2,
      _startProfilerIdleNotifier: _startProfilerIdleNotifier2,
      _stopProfilerIdleNotifier: _stopProfilerIdleNotifier2,
      _tickCallback: _tickCallback2,
      abort: abort2,
      addListener: addListener2,
      allowedNodeEnvironmentFlags: allowedNodeEnvironmentFlags2,
      arch: arch2,
      argv: argv2,
      argv0: argv02,
      assert: assert22,
      availableMemory: availableMemory2,
      binding: binding2,
      channel: channel2,
      chdir: chdir2,
      config: config2,
      connected: connected2,
      constrainedMemory: constrainedMemory2,
      cpuUsage: cpuUsage2,
      cwd: cwd2,
      debugPort: debugPort2,
      disconnect: disconnect2,
      dlopen: dlopen2,
      domain: domain2,
      emit: emit2,
      emitWarning: emitWarning2,
      env: env2,
      eventNames: eventNames2,
      execArgv: execArgv2,
      execPath: execPath2,
      exitCode: exitCode2,
      finalization: finalization2,
      getActiveResourcesInfo: getActiveResourcesInfo2,
      getegid: getegid2,
      geteuid: geteuid2,
      getgid: getgid2,
      getgroups: getgroups2,
      getMaxListeners: getMaxListeners2,
      getuid: getuid2,
      hasUncaughtExceptionCaptureCallback: hasUncaughtExceptionCaptureCallback2,
      hrtime: hrtime32,
      initgroups: initgroups2,
      kill: kill2,
      listenerCount: listenerCount2,
      listeners: listeners2,
      loadEnvFile: loadEnvFile2,
      mainModule: mainModule2,
      memoryUsage: memoryUsage2,
      moduleLoadList: moduleLoadList2,
      nextTick: nextTick2,
      off: off2,
      on: on2,
      once: once2,
      openStdin: openStdin2,
      permission: permission2,
      pid: pid2,
      ppid: ppid2,
      prependListener: prependListener2,
      prependOnceListener: prependOnceListener2,
      rawListeners: rawListeners2,
      reallyExit: reallyExit2,
      ref: ref2,
      release: release2,
      removeAllListeners: removeAllListeners2,
      removeListener: removeListener2,
      report: report2,
      resourceUsage: resourceUsage2,
      send: send2,
      setegid: setegid2,
      seteuid: seteuid2,
      setgid: setgid2,
      setgroups: setgroups2,
      setMaxListeners: setMaxListeners2,
      setSourceMapsEnabled: setSourceMapsEnabled2,
      setuid: setuid2,
      setUncaughtExceptionCaptureCallback: setUncaughtExceptionCaptureCallback2,
      sourceMapsEnabled: sourceMapsEnabled2,
      stderr: stderr2,
      stdin: stdin2,
      stdout: stdout2,
      throwDeprecation: throwDeprecation2,
      title: title2,
      traceDeprecation: traceDeprecation2,
      umask: umask2,
      unref: unref2,
      uptime: uptime2,
      version: version2,
      versions: versions2
    } = unenvProcess2);
    _process2 = {
      abort: abort2,
      addListener: addListener2,
      allowedNodeEnvironmentFlags: allowedNodeEnvironmentFlags2,
      hasUncaughtExceptionCaptureCallback: hasUncaughtExceptionCaptureCallback2,
      setUncaughtExceptionCaptureCallback: setUncaughtExceptionCaptureCallback2,
      loadEnvFile: loadEnvFile2,
      sourceMapsEnabled: sourceMapsEnabled2,
      arch: arch2,
      argv: argv2,
      argv0: argv02,
      chdir: chdir2,
      config: config2,
      connected: connected2,
      constrainedMemory: constrainedMemory2,
      availableMemory: availableMemory2,
      cpuUsage: cpuUsage2,
      cwd: cwd2,
      debugPort: debugPort2,
      dlopen: dlopen2,
      disconnect: disconnect2,
      emit: emit2,
      emitWarning: emitWarning2,
      env: env2,
      eventNames: eventNames2,
      execArgv: execArgv2,
      execPath: execPath2,
      exit: exit2,
      finalization: finalization2,
      features: features2,
      getBuiltinModule: getBuiltinModule2,
      getActiveResourcesInfo: getActiveResourcesInfo2,
      getMaxListeners: getMaxListeners2,
      hrtime: hrtime32,
      kill: kill2,
      listeners: listeners2,
      listenerCount: listenerCount2,
      memoryUsage: memoryUsage2,
      nextTick: nextTick2,
      on: on2,
      off: off2,
      once: once2,
      pid: pid2,
      platform: platform2,
      ppid: ppid2,
      prependListener: prependListener2,
      prependOnceListener: prependOnceListener2,
      rawListeners: rawListeners2,
      release: release2,
      removeAllListeners: removeAllListeners2,
      removeListener: removeListener2,
      report: report2,
      resourceUsage: resourceUsage2,
      setMaxListeners: setMaxListeners2,
      setSourceMapsEnabled: setSourceMapsEnabled2,
      stderr: stderr2,
      stdin: stdin2,
      stdout: stdout2,
      title: title2,
      throwDeprecation: throwDeprecation2,
      traceDeprecation: traceDeprecation2,
      umask: umask2,
      uptime: uptime2,
      version: version2,
      versions: versions2,
      // @ts-expect-error old API
      domain: domain2,
      initgroups: initgroups2,
      moduleLoadList: moduleLoadList2,
      reallyExit: reallyExit2,
      openStdin: openStdin2,
      assert: assert22,
      binding: binding2,
      send: send2,
      exitCode: exitCode2,
      channel: channel2,
      getegid: getegid2,
      geteuid: geteuid2,
      getgid: getgid2,
      getgroups: getgroups2,
      getuid: getuid2,
      setegid: setegid2,
      seteuid: seteuid2,
      setgid: setgid2,
      setgroups: setgroups2,
      setuid: setuid2,
      permission: permission2,
      mainModule: mainModule2,
      _events: _events2,
      _eventsCount: _eventsCount2,
      _exiting: _exiting2,
      _maxListeners: _maxListeners2,
      _debugEnd: _debugEnd2,
      _debugProcess: _debugProcess2,
      _fatalException: _fatalException2,
      _getActiveHandles: _getActiveHandles2,
      _getActiveRequests: _getActiveRequests2,
      _kill: _kill2,
      _preload_modules: _preload_modules2,
      _rawDebug: _rawDebug2,
      _startProfilerIdleNotifier: _startProfilerIdleNotifier2,
      _stopProfilerIdleNotifier: _stopProfilerIdleNotifier2,
      _tickCallback: _tickCallback2,
      _disconnect: _disconnect2,
      _handleQueue: _handleQueue2,
      _pendingMessage: _pendingMessage2,
      _channel: _channel2,
      _send: _send2,
      _linkedBinding: _linkedBinding2
    };
    process_default2 = _process2;
  }
});
var init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process = __esm({
  "../../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/wrangler/_virtual_unenv_global_polyfill-@cloudflare-unenv-preset-node-process"() {
    init_process2();
    globalThis.process = process_default2;
  }
});
var require_crypto = __commonJS({
  "node-built-in-modules:crypto"(exports, module) {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    module.exports = libDefault;
  }
});
var require_lib = __commonJS({
  "../api/_lib.js"(exports, module) {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    var crypto = require_crypto();
    var env22 = /* @__PURE__ */ __name2(() => typeof process !== "undefined" && process.env || {}, "env");
    function findPrefixed(suffix) {
      const e = env22();
      const key = Object.keys(e).find((k) => k.endsWith(suffix) && !k.includes("READ_ONLY"));
      return key ? e[key] : void 0;
    }
    __name(findPrefixed, "findPrefixed");
    __name2(findPrefixed, "findPrefixed");
    var redisUrl = /* @__PURE__ */ __name2(() => env22().KV_REST_API_URL || env22().UPSTASH_REDIS_REST_URL || findPrefixed("_REST_API_URL"), "redisUrl");
    var redisToken = /* @__PURE__ */ __name2(() => env22().KV_REST_API_TOKEN || env22().UPSTASH_REDIS_REST_TOKEN || findPrefixed("_REST_API_TOKEN"), "redisToken");
    function dbConfigured() {
      return Boolean(redisUrl() && redisToken());
    }
    __name(dbConfigured, "dbConfigured");
    __name2(dbConfigured, "dbConfigured");
    async function redis(command) {
      if (!dbConfigured()) throw new Error("Database is not configured");
      const res = await fetch(redisUrl(), {
        method: "POST",
        headers: { Authorization: `Bearer ${redisToken()}`, "Content-Type": "application/json" },
        body: JSON.stringify(command)
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || `Redis error ${res.status}`);
      return data.result;
    }
    __name(redis, "redis");
    __name2(redis, "redis");
    async function getRec(hash, id2) {
      if (!id2) return null;
      const raw = await redis(["HGET", hash, String(id2)]);
      return raw ? JSON.parse(raw) : null;
    }
    __name(getRec, "getRec");
    __name2(getRec, "getRec");
    async function putRec(hash, rec) {
      await redis(["HSET", hash, rec.id, JSON.stringify(rec)]);
      return rec;
    }
    __name(putRec, "putRec");
    __name2(putRec, "putRec");
    async function delRec(hash, id2) {
      await redis(["HDEL", hash, String(id2)]);
    }
    __name(delRec, "delRec");
    __name2(delRec, "delRec");
    async function listRec(hash, filter) {
      const vals = await redis(["HVALS", hash]) || [];
      const all = vals.map((v) => JSON.parse(v));
      return (filter ? all.filter(filter) : all).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }
    __name(listRec, "listRec");
    __name2(listRec, "listRec");
    var DEFAULT_CONTENT = {
      offer: { enabled: true, text: "New clients get 20% OFF their first project.", cta: "Claim offer" },
      hero: {
        eyebrow: "Digital growth agency \xB7 India to the world",
        title: "Crooked roads.",
        highlight: "Straight results.",
        subtitle: "Branding, performance ads, websites, apps and WhatsApp automation \u2014 planned, built and run by one focused team, with every rupee and every result visible in your own client dashboard."
      },
      stats: [
        { value: "30", suffix: "+", label: "Services under one roof" },
        { value: "20", suffix: "%", label: "Off your first project" },
        { value: "2", suffix: " hrs", label: "Typical reply time" },
        { value: "24", suffix: "/7", label: "Client dashboard access" }
      ],
      contact: {
        phone: "+91 84629 42003",
        whatsapp: "918462942003",
        email: "ashtavakramedia.agency@gmail.com",
        instagram: "ashtavakramedia",
        linkedin: ""
      }
    };
    var DEFAULT_SETTINGS = {
      business: {
        name: "Ashtavakra Media",
        email: "ashtavakramedia.agency@gmail.com",
        phone: "+91 84629 42003",
        address: "India",
        gstin: "",
        website: "https://ashtavakramedia.agency"
      },
      payment: {
        upi: "",
        payee: "Ashtavakra Media",
        bankName: "",
        accountName: "",
        accountNo: "",
        ifsc: "",
        note: "After paying, click \u201CI have paid\u201D and enter the UPI reference / UTR number."
      },
      invoice: {
        prefix: "AM",
        taxLabel: "GST",
        taxRate: 18,
        terms: "Payment due within 7 days. Work starts / continues after payment is confirmed."
      },
      booking: {
        enabled: true,
        days: [1, 2, 3, 4, 5, 6],
        // 0 = Sunday
        start: "10:00",
        end: "19:00",
        slot: 30,
        leadHours: 3,
        maxDays: 30,
        blocked: []
      }
    };
    function deepMerge(base, over) {
      if (!over || typeof over !== "object" || Array.isArray(over)) return over === void 0 ? base : over;
      const out = { ...base };
      for (const k of Object.keys(over)) {
        out[k] = base && typeof base[k] === "object" && !Array.isArray(base[k]) ? deepMerge(base[k], over[k]) : over[k];
      }
      return out;
    }
    __name(deepMerge, "deepMerge");
    __name2(deepMerge, "deepMerge");
    function mergeContent(saved) {
      const s = saved && typeof saved === "object" ? saved : {};
      return {
        offer: { ...DEFAULT_CONTENT.offer, ...s.offer || {} },
        hero: { ...DEFAULT_CONTENT.hero, ...s.hero || {} },
        stats: Array.isArray(s.stats) && s.stats.length ? s.stats.slice(0, 4) : DEFAULT_CONTENT.stats,
        contact: { ...DEFAULT_CONTENT.contact, ...s.contact || {} }
      };
    }
    __name(mergeContent, "mergeContent");
    __name2(mergeContent, "mergeContent");
    async function getContent() {
      if (!dbConfigured()) return DEFAULT_CONTENT;
      try {
        const raw = await redis(["GET", "site:content"]);
        return mergeContent(raw ? JSON.parse(raw) : null);
      } catch {
        return DEFAULT_CONTENT;
      }
    }
    __name(getContent, "getContent");
    __name2(getContent, "getContent");
    async function getSettings() {
      if (!dbConfigured()) return DEFAULT_SETTINGS;
      try {
        const raw = await redis(["GET", "site:settings"]);
        return deepMerge(DEFAULT_SETTINGS, raw ? JSON.parse(raw) : {});
      } catch {
        return DEFAULT_SETTINGS;
      }
    }
    __name(getSettings, "getSettings");
    __name2(getSettings, "getSettings");
    var TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1e3;
    function secret() {
      return process.env.ADMIN_SECRET || process.env.ADMIN_PASSWORD || "";
    }
    __name(secret, "secret");
    __name2(secret, "secret");
    function sign(payload) {
      return crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
    }
    __name(sign, "sign");
    __name2(sign, "sign");
    function createToken() {
      const payload = Buffer.from(JSON.stringify({ exp: Date.now() + TOKEN_TTL_MS })).toString("base64url");
      return `${payload}.${sign(payload)}`;
    }
    __name(createToken, "createToken");
    __name2(createToken, "createToken");
    function safeEqual(a, b) {
      const ab = Buffer.from(String(a));
      const bb = Buffer.from(String(b));
      return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
    }
    __name(safeEqual, "safeEqual");
    __name2(safeEqual, "safeEqual");
    function verifyToken(token) {
      if (!secret() || !token || typeof token !== "string") return false;
      const [payload, sig] = token.split(".");
      if (!payload || !sig || !safeEqual(sig, sign(payload))) return false;
      try {
        const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
        return typeof exp === "number" && exp > Date.now();
      } catch {
        return false;
      }
    }
    __name(verifyToken, "verifyToken");
    __name2(verifyToken, "verifyToken");
    function checkPassword(pw) {
      const real = process.env.ADMIN_PASSWORD;
      return Boolean(real) && typeof pw === "string" && safeEqual(pw, real);
    }
    __name(checkPassword, "checkPassword");
    __name2(checkPassword, "checkPassword");
    function isAdmin(req) {
      const h = req.headers.authorization || "";
      return verifyToken(h.startsWith("Bearer ") ? h.slice(7) : "");
    }
    __name(isAdmin, "isAdmin");
    __name2(isAdmin, "isAdmin");
    var SESSION_TTL = 30 * 24 * 60 * 60;
    var COOKIE = "am_sess";
    function hashPassword(pw) {
      const salt = crypto.randomBytes(16).toString("base64url");
      const hash = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 }).toString("base64url");
      return `scrypt$${salt}$${hash}`;
    }
    __name(hashPassword, "hashPassword");
    __name2(hashPassword, "hashPassword");
    function verifyPassword(pw, stored) {
      if (typeof pw !== "string" || typeof stored !== "string") return false;
      const [algo, salt, hash] = stored.split("$");
      if (algo !== "scrypt" || !salt || !hash) return false;
      const test = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 }).toString("base64url");
      return safeEqual(test, hash);
    }
    __name(verifyPassword, "verifyPassword");
    __name2(verifyPassword, "verifyPassword");
    var sha = /* @__PURE__ */ __name2((s) => crypto.createHash("sha256").update(s).digest("hex"), "sha");
    function parseCookies(req) {
      const out = {};
      String(req.headers.cookie || "").split(";").forEach((p) => {
        const i = p.indexOf("=");
        if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
      });
      return out;
    }
    __name(parseCookies, "parseCookies");
    __name2(parseCookies, "parseCookies");
    function isLocal(req) {
      return /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(String(req.headers.host || ""));
    }
    __name(isLocal, "isLocal");
    __name2(isLocal, "isLocal");
    function sessionCookie(req, token, maxAge) {
      return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${isLocal(req) ? "" : "; Secure"}`;
    }
    __name(sessionCookie, "sessionCookie");
    __name2(sessionCookie, "sessionCookie");
    async function createSession(req, res, userId) {
      const token = crypto.randomBytes(32).toString("base64url");
      await redis(["SET", `sess:${sha(token)}`, userId, "EX", String(SESSION_TTL)]);
      res.setHeader("Set-Cookie", sessionCookie(req, token, SESSION_TTL));
    }
    __name(createSession, "createSession");
    __name2(createSession, "createSession");
    async function destroySession(req, res) {
      const token = parseCookies(req)[COOKIE];
      if (token) await redis(["DEL", `sess:${sha(token)}`]).catch(() => {
      });
      res.setHeader("Set-Cookie", sessionCookie(req, "", 0));
    }
    __name(destroySession, "destroySession");
    __name2(destroySession, "destroySession");
    async function currentUser(req) {
      const token = parseCookies(req)[COOKIE];
      if (!token || token.length > 100 || !dbConfigured()) return null;
      const uid = await redis(["GET", `sess:${sha(token)}`]);
      if (!uid) return null;
      const user = await getRec("users", uid);
      if (!user || user.status === "suspended") return null;
      return user;
    }
    __name(currentUser, "currentUser");
    __name2(currentUser, "currentUser");
    function publicUser(u) {
      if (!u) return null;
      const { passHash, ...rest } = u;
      return rest;
    }
    __name(publicUser, "publicUser");
    __name2(publicUser, "publicUser");
    function readBody(req) {
      if (req.body && typeof req.body === "object") return req.body;
      try {
        return JSON.parse(req.body || "{}");
      } catch {
        return {};
      }
    }
    __name(readBody, "readBody");
    __name2(readBody, "readBody");
    function clean(v, max = 500) {
      return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
    }
    __name(clean, "clean");
    __name2(clean, "clean");
    function cleanMultiline(v, max = 2e3) {
      return String(v == null ? "" : v).replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, max);
    }
    __name(cleanMultiline, "cleanMultiline");
    __name2(cleanMultiline, "cleanMultiline");
    function num(v, min = 0, max = 1e12) {
      const n = Number(v);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
    }
    __name(num, "num");
    __name2(num, "num");
    var EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
    function id() {
      return `${Date.now().toString(36)}${crypto.randomBytes(5).toString("hex")}`;
    }
    __name(id, "id");
    __name2(id, "id");
    function clientIp(req) {
      return String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
    }
    __name(clientIp, "clientIp");
    __name2(clientIp, "clientIp");
    async function rateLimited(req, bucket, limit = 5, windowSec = 600, key) {
      const k = `rl:${bucket}:${key || clientIp(req)}`;
      const count32 = await redis(["INCR", k]);
      if (count32 === 1) await redis(["EXPIRE", k, String(windowSec)]);
      return count32 > limit;
    }
    __name(rateLimited, "rateLimited");
    __name2(rateLimited, "rateLimited");
    function sameOrigin(req) {
      if (req.method === "GET") return true;
      const origin = req.headers.origin;
      if (!origin) return true;
      try {
        return new URL(origin).host === req.headers.host;
      } catch {
        return false;
      }
    }
    __name(sameOrigin, "sameOrigin");
    __name2(sameOrigin, "sameOrigin");
    function send22(res, status, data) {
      res.setHeader("Cache-Control", "no-store");
      res.status(status).json(data);
    }
    __name(send22, "send2");
    __name2(send22, "send");
    module.exports = {
      redis,
      dbConfigured,
      getRec,
      putRec,
      delRec,
      listRec,
      DEFAULT_CONTENT,
      DEFAULT_SETTINGS,
      deepMerge,
      mergeContent,
      getContent,
      getSettings,
      createToken,
      checkPassword,
      isAdmin,
      hashPassword,
      verifyPassword,
      createSession,
      destroySession,
      currentUser,
      publicUser,
      readBody,
      clean,
      cleanMultiline,
      num,
      EMAIL_RE,
      id,
      rateLimited,
      sameOrigin,
      send: send22
    };
  }
});
var require_public = __commonJS({
  "../api/public.js"(exports, module) {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    var {
      redis,
      dbConfigured,
      getContent,
      getSettings,
      listRec,
      putRec,
      currentUser,
      readBody,
      clean,
      cleanMultiline,
      EMAIL_RE,
      id,
      rateLimited,
      sameOrigin,
      send: send22
    } = require_lib();
    var IST_OFFSET = 330 * 6e4;
    var pad = /* @__PURE__ */ __name2((n) => String(n).padStart(2, "0"), "pad");
    function istNow() {
      return new Date(Date.now() + IST_OFFSET);
    }
    __name(istNow, "istNow");
    __name2(istNow, "istNow");
    function ymd(d) {
      return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
    }
    __name(ymd, "ymd");
    __name2(ymd, "ymd");
    function toMin(hhmm) {
      const [h, m] = String(hhmm).split(":").map(Number);
      return h * 60 + m;
    }
    __name(toMin, "toMin");
    __name2(toMin, "toMin");
    function fromMin(m) {
      return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
    }
    __name(fromMin, "fromMin");
    __name2(fromMin, "fromMin");
    function bookableDays(b) {
      const out = [];
      const now = istNow();
      for (let i = 0; i <= b.maxDays; i++) {
        const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + i));
        const key = ymd(d);
        if (b.days.includes(d.getUTCDay()) && !(b.blocked || []).includes(key)) out.push(key);
      }
      return out;
    }
    __name(bookableDays, "bookableDays");
    __name2(bookableDays, "bookableDays");
    async function freeSlots(b, date) {
      if (!bookableDays(b).includes(date)) return [];
      const now = istNow();
      const [Y, M, D] = date.split("-").map(Number);
      const dayStartMs = Date.UTC(Y, M - 1, D);
      const earliest = now.getTime() + b.leadHours * 36e5;
      const taken = new Set(
        (await listRec("meetings", (m) => m.date === date && (m.status === "pending" || m.status === "confirmed"))).map((m) => m.time)
      );
      const slots = [];
      for (let m = toMin(b.start); m + b.slot <= toMin(b.end); m += b.slot) {
        if (dayStartMs + m * 6e4 < earliest) continue;
        const t = fromMin(m);
        if (!taken.has(t)) slots.push(t);
      }
      return slots;
    }
    __name(freeSlots, "freeSlots");
    __name2(freeSlots, "freeSlots");
    module.exports = async (req, res) => {
      try {
        if (req.method === "GET") {
          const action2 = String(req.query && req.query.action || "content");
          if (action2 === "content") {
            const content = await getContent();
            const settings = await getSettings();
            let reviews = [];
            if (dbConfigured()) {
              try {
                reviews = (await listRec("reviews", (r) => r.approved)).slice(0, 12).map(({ name, rating, message, createdAt }) => ({ name, rating, message, createdAt }));
              } catch {
                reviews = [];
              }
            }
            res.setHeader("Cache-Control", "public, s-maxage=30, stale-while-revalidate=300");
            return res.status(200).json({ ...content, reviews, booking: { enabled: settings.booking.enabled && dbConfigured() } });
          }
          if (!dbConfigured()) return send22(res, 503, { error: "Booking is not available yet" });
          const b2 = (await getSettings()).booking;
          if (!b2.enabled) return send22(res, 200, { days: [], slots: [], disabled: true });
          if (action2 === "days") return send22(res, 200, { days: bookableDays(b2), slot: b2.slot, tz: "Asia/Kolkata" });
          if (action2 === "slots") {
            const date = clean(req.query.date, 10);
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return send22(res, 400, { error: "Bad date" });
            return send22(res, 200, { date, slots: await freeSlots(b2, date), slot: b2.slot, tz: "Asia/Kolkata" });
          }
          return send22(res, 400, { error: "Unknown action" });
        }
        if (req.method !== "POST") return send22(res, 405, { error: "Method not allowed" });
        if (!sameOrigin(req)) return send22(res, 403, { error: "Forbidden" });
        if (!dbConfigured()) return send22(res, 503, { error: "Storage not configured" });
        const b = readBody(req);
        if (b.website) return send22(res, 200, { ok: true });
        const action = String(b.action || "");
        if (action === "lead") {
          const lead = {
            id: id(),
            name: clean(b.name, 120),
            phone: clean(b.phone, 40),
            email: clean(b.email, 160),
            business: clean(b.business, 160),
            service: clean(b.service, 120),
            budget: clean(b.budget, 60),
            message: cleanMultiline(b.message, 2e3),
            source: clean(b.source, 40) || "website",
            status: "new",
            notes: "",
            createdAt: Date.now()
          };
          if (!lead.name || !lead.phone) return send22(res, 400, { error: "Name and phone are required" });
          if (await rateLimited(req, "lead", 6, 600)) return send22(res, 429, { error: "Too many requests, please try again later" });
          await putRec("leads", lead);
          return send22(res, 200, { ok: true });
        }
        if (action === "feedback") {
          const rating = Math.round(Number(b.rating));
          if (!(rating >= 1 && rating <= 5)) return send22(res, 400, { error: "Please choose a rating from 1 to 5" });
          if (await rateLimited(req, "feedback", 3, 600)) return send22(res, 429, { error: "Too many requests, please try again later" });
          await putRec("reviews", { id: id(), name: clean(b.name, 80) || "Anonymous", rating, message: cleanMultiline(b.message, 1e3), approved: false, createdAt: Date.now() });
          return send22(res, 200, { ok: true });
        }
        if (action === "book") {
          const settings = await getSettings();
          const bk = settings.booking;
          if (!bk.enabled) return send22(res, 400, { error: "Online booking is currently closed. Please message us on WhatsApp." });
          const user = await currentUser(req);
          const m = {
            id: id(),
            userId: user ? user.id : null,
            name: clean(b.name, 120) || user && user.name || "",
            email: clean(b.email, 160).toLowerCase() || user && user.email || "",
            phone: clean(b.phone, 40) || user && user.phone || "",
            business: clean(b.business, 160),
            topic: clean(b.topic, 120),
            notes: cleanMultiline(b.notes, 1500),
            date: clean(b.date, 10),
            time: clean(b.time, 5),
            duration: bk.slot,
            tz: "Asia/Kolkata",
            visitorTz: clean(b.visitorTz, 60),
            status: "pending",
            meetLink: "",
            adminNote: "",
            createdAt: Date.now()
          };
          if (m.name.length < 2) return send22(res, 400, { error: "Please enter your name" });
          if (!EMAIL_RE.test(m.email)) return send22(res, 400, { error: "Please enter a valid email" });
          if (m.phone.replace(/\D/g, "").length < 8) return send22(res, 400, { error: "Please enter a valid phone / WhatsApp number" });
          if (await rateLimited(req, "book", 4, 3600)) return send22(res, 429, { error: "Too many bookings from this network. Please message us on WhatsApp." });
          const free = await freeSlots(bk, m.date);
          if (!free.includes(m.time)) return send22(res, 409, { error: "Sorry, that slot was just taken. Please pick another time." });
          const lock = await redis(["SET", `mlock:${m.date}:${m.time}`, m.id, "NX", "EX", String(60 * 60 * 24 * 40)]);
          if (lock !== "OK") return send22(res, 409, { error: "Sorry, that slot was just taken. Please pick another time." });
          await putRec("meetings", m);
          return send22(res, 200, { ok: true, meeting: { id: m.id, date: m.date, time: m.time, duration: m.duration } });
        }
        return send22(res, 400, { error: "Unknown action" });
      } catch (e) {
        return send22(res, 500, { error: "Server error" });
      }
    };
  }
});
var require_auth = __commonJS({
  "../api/auth.js"(exports, module) {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    var {
      redis,
      dbConfigured,
      putRec,
      getRec,
      hashPassword,
      verifyPassword,
      createSession,
      destroySession,
      currentUser,
      publicUser,
      readBody,
      clean,
      num,
      EMAIL_RE,
      id,
      rateLimited,
      sameOrigin,
      send: send22
    } = require_lib();
    var GENDERS = ["Male", "Female", "Other", "Prefer not to say"];
    var TURNOVERS = ["Just starting", "Under \u20B95 lakh", "\u20B95\u201325 lakh", "\u20B925 lakh \u2013 1 crore", "\u20B91\u201310 crore", "Above \u20B910 crore", "Prefer not to say"];
    function profileFrom(b) {
      return {
        name: clean(b.name, 100),
        phone: clean(b.phone, 30),
        age: Math.round(num(b.age, 0, 120)) || null,
        gender: GENDERS.includes(b.gender) ? b.gender : "",
        city: clean(b.city, 80),
        country: clean(b.country, 80),
        occupation: clean(b.occupation, 120),
        business: clean(b.business, 160),
        industry: clean(b.industry, 120),
        turnover: TURNOVERS.includes(b.turnover) ? b.turnover : "",
        website: clean(b.website, 200)
      };
    }
    __name(profileFrom, "profileFrom");
    __name2(profileFrom, "profileFrom");
    function validateProfile(p) {
      if (p.name.length < 2) return "Please enter your full name";
      if (p.phone.replace(/\D/g, "").length < 8) return "Please enter a valid phone / WhatsApp number";
      if (!p.age || p.age < 18) return "You must be 18 or older to create an account";
      if (!p.gender) return "Please choose your gender";
      if (!p.city || !p.country) return "Please enter your city and country";
      if (!p.occupation) return "Please tell us what work you do";
      if (!p.turnover) return "Please choose your business turnover";
      return "";
    }
    __name(validateProfile, "validateProfile");
    __name2(validateProfile, "validateProfile");
    function passwordProblem(pw) {
      if (typeof pw !== "string" || pw.length < 8) return "Password must be at least 8 characters";
      if (pw.length > 128) return "Password is too long";
      if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return "Password must contain letters and numbers";
      return "";
    }
    __name(passwordProblem, "passwordProblem");
    __name2(passwordProblem, "passwordProblem");
    module.exports = async (req, res) => {
      try {
        if (!dbConfigured()) return send22(res, 503, { error: "Accounts are not available yet" });
        if (req.method === "GET") return send22(res, 200, { user: publicUser(await currentUser(req)) });
        if (req.method !== "POST") return send22(res, 405, { error: "Method not allowed" });
        if (!sameOrigin(req)) return send22(res, 403, { error: "Forbidden" });
        const b = readBody(req);
        const action = String(b.action || "");
        if (action === "signup") {
          if (b.website_hp) return send22(res, 200, { ok: true });
          const email = clean(b.email, 160).toLowerCase();
          if (!EMAIL_RE.test(email)) return send22(res, 400, { error: "Please enter a valid email address" });
          const pwErr = passwordProblem(b.password);
          if (pwErr) return send22(res, 400, { error: pwErr });
          const p = profileFrom(b);
          const pErr = validateProfile(p);
          if (pErr) return send22(res, 400, { error: pErr });
          if (!b.consent) return send22(res, 400, { error: "Please accept the Terms and Privacy Policy" });
          if (await rateLimited(req, "signup", 5, 3600)) return send22(res, 429, { error: "Too many sign-ups from this network. Try again later." });
          const uid = id();
          const claimed = await redis(["HSETNX", "useremail", email, uid]);
          if (!claimed) return send22(res, 409, { error: "An account with this email already exists. Please log in." });
          const user = { id: uid, email, passHash: hashPassword(b.password), ...p, status: "active", notes: "", createdAt: Date.now(), lastLogin: Date.now() };
          await putRec("users", user);
          await createSession(req, res, uid);
          return send22(res, 200, { user: publicUser(user) });
        }
        if (action === "login") {
          const email = clean(b.email, 160).toLowerCase();
          if (await rateLimited(req, "login-ip", 20, 900)) return send22(res, 429, { error: "Too many attempts. Please wait 15 minutes." });
          if (await rateLimited(req, "login-email", 8, 900, email)) return send22(res, 429, { error: "Too many attempts for this account. Please wait 15 minutes." });
          const uid = await redis(["HGET", "useremail", email]);
          const user = uid ? await getRec("users", uid) : null;
          if (!user || !verifyPassword(String(b.password || ""), user.passHash)) {
            await new Promise((r) => setTimeout(r, 500));
            return send22(res, 401, { error: "Wrong email or password" });
          }
          if (user.status === "suspended") return send22(res, 403, { error: "This account is suspended. Please contact support." });
          user.lastLogin = Date.now();
          await putRec("users", user);
          await createSession(req, res, user.id);
          return send22(res, 200, { user: publicUser(user) });
        }
        if (action === "logout") {
          await destroySession(req, res);
          return send22(res, 200, { ok: true });
        }
        return send22(res, 400, { error: "Unknown action" });
      } catch (e) {
        return send22(res, 500, { error: "Server error" });
      }
    };
    module.exports.profileFrom = profileFrom;
    module.exports.validateProfile = validateProfile;
    module.exports.passwordProblem = passwordProblem;
    module.exports.TURNOVERS = TURNOVERS;
    module.exports.GENDERS = GENDERS;
  }
});
var require_client = __commonJS({
  "../api/client.js"(exports, module) {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    var {
      redis,
      getRec,
      putRec,
      listRec,
      getSettings,
      currentUser,
      publicUser,
      destroySession,
      hashPassword,
      verifyPassword,
      readBody,
      clean,
      cleanMultiline,
      num,
      id,
      rateLimited,
      sameOrigin,
      send: send22
    } = require_lib();
    var { profileFrom, validateProfile, passwordProblem } = require_auth();
    var SERVICES = ["Brand Identity", "Social Media Management", "Reels & Video Production", "Meta & Google Ads", "Website Development", "SEO & Local SEO", "Lead Generation", "Content & Graphic Design", "WhatsApp Business API", "App / Software Development", "Something else"];
    function clientProject(p) {
      const { adminNotes, ...rest } = p;
      if (!p.showAds) rest.campaigns = [];
      return rest;
    }
    __name(clientProject, "clientProject");
    __name2(clientProject, "clientProject");
    function clientInvoice(inv) {
      const { internalNote, ...rest } = inv;
      return rest;
    }
    __name(clientInvoice, "clientInvoice");
    __name2(clientInvoice, "clientInvoice");
    module.exports = async (req, res) => {
      try {
        if (req.method !== "POST") return send22(res, 405, { error: "Method not allowed" });
        if (!sameOrigin(req)) return send22(res, 403, { error: "Forbidden" });
        const user = await currentUser(req);
        if (!user) return send22(res, 401, { error: "Please log in" });
        const b = readBody(req);
        const action = String(b.action || "");
        const mine = /* @__PURE__ */ __name2((x) => x.userId === user.id, "mine");
        switch (action) {
          case "overview": {
            const [projects, invoices, meetings, requests, settings, meta] = await Promise.all([
              listRec("projects", (p) => mine(p) && p.visible !== false),
              listRec("invoices", (i) => mine(i) && i.status !== "draft"),
              listRec("meetings", (m) => mine(m) || m.email && m.email === user.email),
              listRec("requests", mine),
              getSettings(),
              redis(["HGET", "chatmeta", user.id])
            ]);
            return send22(res, 200, {
              user: publicUser(user),
              projects: projects.map(clientProject),
              invoices: invoices.map(clientInvoice),
              meetings,
              requests,
              services: SERVICES,
              payment: settings.payment,
              business: settings.business,
              chat: meta ? JSON.parse(meta) : null
            });
          }
          case "profile.update": {
            const p = profileFrom({ ...user, ...b });
            const err = validateProfile(p);
            if (err) return send22(res, 400, { error: err });
            const updated = { ...user, ...p, updatedAt: Date.now() };
            await putRec("users", updated);
            return send22(res, 200, { user: publicUser(updated) });
          }
          case "password.change": {
            if (await rateLimited(req, "pwchange", 6, 900, user.id)) return send22(res, 429, { error: "Too many attempts. Wait 15 minutes." });
            if (!verifyPassword(String(b.current || ""), user.passHash)) return send22(res, 400, { error: "Current password is wrong" });
            const err = passwordProblem(b.next);
            if (err) return send22(res, 400, { error: err });
            await putRec("users", { ...user, passHash: hashPassword(b.next), updatedAt: Date.now() });
            return send22(res, 200, { ok: true });
          }
          case "request.create": {
            const r = {
              id: id(),
              userId: user.id,
              clientName: user.name,
              service: SERVICES.includes(b.service) ? b.service : "Something else",
              details: cleanMultiline(b.details, 3e3),
              budget: clean(b.budget, 60),
              timeline: clean(b.timeline, 60),
              status: "new",
              adminNote: "",
              createdAt: Date.now()
            };
            if (r.details.length < 10) return send22(res, 400, { error: "Please describe what you need (at least a sentence)" });
            if (await rateLimited(req, "request", 10, 3600, user.id)) return send22(res, 429, { error: "Too many requests. Try again later." });
            await putRec("requests", r);
            return send22(res, 200, { request: r });
          }
          case "invoice.claim": {
            const inv = await getRec("invoices", clean(b.id, 40));
            if (!inv || !mine(inv) || inv.status === "draft") return send22(res, 404, { error: "Invoice not found" });
            if (inv.status === "paid") return send22(res, 400, { error: "This invoice is already paid" });
            inv.claim = { ref: clean(b.ref, 80), method: clean(b.method, 30) || "UPI", at: Date.now() };
            if (!inv.claim.ref) return send22(res, 400, { error: "Please enter the UPI reference / UTR / transaction ID" });
            inv.status = "verifying";
            await putRec("invoices", inv);
            return send22(res, 200, { invoice: clientInvoice(inv) });
          }
          case "meeting.cancel": {
            const m = await getRec("meetings", clean(b.id, 40));
            if (!m || !(mine(m) || m.email === user.email)) return send22(res, 404, { error: "Meeting not found" });
            if (m.status === "cancelled" || m.status === "done") return send22(res, 400, { error: "This meeting can no longer be cancelled" });
            m.status = "cancelled";
            m.cancelledBy = "client";
            m.updatedAt = Date.now();
            await putRec("meetings", m);
            await redis(["DEL", `mlock:${m.date}:${m.time}`]);
            return send22(res, 200, { meeting: m });
          }
          case "chat.list": {
            const after = Math.max(0, Math.floor(num(b.after, 0, 1e9)));
            const raw = await redis(["LRANGE", `chat:${user.id}`, String(after), "-1"]) || [];
            const meta = await redis(["HGET", "chatmeta", user.id]);
            if (meta) {
              const m = JSON.parse(meta);
              if (m.unreadClient) {
                m.unreadClient = 0;
                await redis(["HSET", "chatmeta", user.id, JSON.stringify(m)]);
              }
            }
            return send22(res, 200, { messages: raw.map((x) => JSON.parse(x)), next: after + raw.length });
          }
          case "chat.send": {
            const text = cleanMultiline(b.text, 2e3);
            if (!text) return send22(res, 400, { error: "Message is empty" });
            if (await rateLimited(req, "chat", 30, 60, user.id)) return send22(res, 429, { error: "You are sending messages too fast" });
            const msg = { from: "client", text, at: Date.now() };
            await redis(["RPUSH", `chat:${user.id}`, JSON.stringify(msg)]);
            await redis(["LTRIM", `chat:${user.id}`, "-1000", "-1"]);
            const metaRaw = await redis(["HGET", "chatmeta", user.id]);
            const meta = metaRaw ? JSON.parse(metaRaw) : { unreadAdmin: 0, unreadClient: 0 };
            Object.assign(meta, { name: user.name, email: user.email, lastText: text.slice(0, 120), lastAt: msg.at, lastFrom: "client", unreadAdmin: (meta.unreadAdmin || 0) + 1 });
            await redis(["HSET", "chatmeta", user.id, JSON.stringify(meta)]);
            return send22(res, 200, { message: msg });
          }
          case "account.delete": {
            if (!verifyPassword(String(b.password || ""), user.passHash)) return send22(res, 400, { error: "Password is wrong" });
            await redis(["HDEL", "useremail", user.email]);
            await redis(["HDEL", "users", user.id]);
            await redis(["DEL", `chat:${user.id}`]);
            await redis(["HDEL", "chatmeta", user.id]);
            await destroySession(req, res);
            return send22(res, 200, { ok: true });
          }
          default:
            return send22(res, 400, { error: "Unknown action" });
        }
      } catch (e) {
        return send22(res, 500, { error: "Server error" });
      }
    };
  }
});
var require_admin = __commonJS({
  "../api/admin.js"(exports, module) {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    var crypto = require_crypto();
    var {
      redis,
      dbConfigured,
      getRec,
      putRec,
      delRec,
      listRec,
      getContent,
      mergeContent,
      getSettings,
      deepMerge,
      DEFAULT_SETTINGS,
      createToken,
      checkPassword,
      isAdmin,
      hashPassword,
      publicUser,
      readBody,
      clean,
      cleanMultiline,
      num,
      EMAIL_RE,
      id,
      rateLimited,
      sameOrigin,
      send: send22
    } = require_lib();
    var LEAD_STATUSES = ["new", "contacted", "in-progress", "won", "lost"];
    var MEETING_STATUSES = ["pending", "confirmed", "done", "cancelled", "no-show"];
    var REQUEST_STATUSES = ["new", "reviewing", "quoted", "accepted", "in-progress", "completed", "declined"];
    var INVOICE_STATUSES = ["draft", "due", "verifying", "paid", "cancelled"];
    var PROJECT_STATUSES = ["planning", "in-progress", "live", "paused", "completed"];
    var PAY_MODES = ["UPI", "Bank transfer", "Cash", "Card", "Razorpay", "Cheque", "Other"];
    async function updateRec(hash, rid, patch) {
      const rec = await getRec(hash, rid);
      if (!rec) return null;
      return putRec(hash, { ...rec, ...patch, updatedAt: Date.now() });
    }
    __name(updateRec, "updateRec");
    __name2(updateRec, "updateRec");
    function cleanContent(c) {
      const src = c && typeof c === "object" ? c : {};
      const o = src.offer || {}, h = src.hero || {}, ct = src.contact || {};
      return mergeContent({
        offer: { enabled: Boolean(o.enabled), text: clean(o.text, 160), cta: clean(o.cta, 40) },
        hero: { eyebrow: clean(h.eyebrow, 100), title: clean(h.title, 120), highlight: clean(h.highlight, 120), subtitle: cleanMultiline(h.subtitle, 400) },
        stats: (Array.isArray(src.stats) ? src.stats : []).slice(0, 4).map((s) => ({
          value: clean(s && s.value, 10).replace(/[^0-9.]/g, "") || "0",
          suffix: clean(s && s.suffix, 10),
          label: clean(s && s.label, 60)
        })),
        contact: {
          phone: clean(ct.phone, 40),
          whatsapp: clean(ct.whatsapp, 20).replace(/\D/g, ""),
          email: clean(ct.email, 160),
          instagram: clean(ct.instagram, 60).replace(/^@/, ""),
          linkedin: clean(ct.linkedin, 200)
        }
      });
    }
    __name(cleanContent, "cleanContent");
    __name2(cleanContent, "cleanContent");
    function cleanSettings(s) {
      const src = s && typeof s === "object" ? s : {};
      const bz = src.business || {}, p = src.payment || {}, iv = src.invoice || {}, bk = src.booking || {};
      const time32 = /* @__PURE__ */ __name2((v, d) => /^\d{2}:\d{2}$/.test(v) ? v : d, "time");
      return deepMerge(DEFAULT_SETTINGS, {
        business: { name: clean(bz.name, 120) || DEFAULT_SETTINGS.business.name, email: clean(bz.email, 160), phone: clean(bz.phone, 40), address: cleanMultiline(bz.address, 400), gstin: clean(bz.gstin, 20).toUpperCase(), website: clean(bz.website, 200) },
        payment: {
          upi: clean(p.upi, 80).replace(/\s/g, ""),
          payee: clean(p.payee, 120),
          bankName: clean(p.bankName, 120),
          accountName: clean(p.accountName, 120),
          accountNo: clean(p.accountNo, 34).replace(/\s/g, ""),
          ifsc: clean(p.ifsc, 15).toUpperCase(),
          note: cleanMultiline(p.note, 300)
        },
        invoice: { prefix: clean(iv.prefix, 8).replace(/[^A-Za-z0-9]/g, "") || "AM", taxLabel: clean(iv.taxLabel, 20) || "GST", taxRate: iv.taxRate == null || iv.taxRate === "" ? 18 : num(iv.taxRate, 0, 50), terms: iv.terms == null ? DEFAULT_SETTINGS.invoice.terms : cleanMultiline(iv.terms, 600) },
        booking: {
          enabled: Boolean(bk.enabled),
          days: (Array.isArray(bk.days) ? bk.days : []).map(Number).filter((d) => d >= 0 && d <= 6),
          start: time32(bk.start, "10:00"),
          end: time32(bk.end, "19:00"),
          slot: [15, 20, 30, 45, 60].includes(Number(bk.slot)) ? Number(bk.slot) : 30,
          leadHours: bk.leadHours == null || bk.leadHours === "" ? 3 : Math.round(num(bk.leadHours, 0, 168)),
          maxDays: bk.maxDays == null || bk.maxDays === "" ? 30 : Math.round(num(bk.maxDays, 1, 90)),
          blocked: (Array.isArray(bk.blocked) ? bk.blocked : []).map((d) => clean(d, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(0, 200)
        }
      });
    }
    __name(cleanSettings, "cleanSettings");
    __name2(cleanSettings, "cleanSettings");
    function calcInvoice(inv) {
      const items = (Array.isArray(inv.items) ? inv.items : []).slice(0, 50).map((it) => ({
        desc: cleanMultiline(it && it.desc, 300),
        qty: num(it && it.qty, 0, 1e6),
        rate: Math.round(num(it && it.rate, 0, 1e10) * 100) / 100
      })).filter((it) => it.desc);
      const subtotal = items.reduce((s, it) => s + it.qty * it.rate, 0);
      const discount = Math.min(subtotal, num(inv.discount, 0, 1e10));
      const taxRate = num(inv.taxRate, 0, 50);
      const tax = Math.round((subtotal - discount) * taxRate) / 100;
      const total = Math.round((subtotal - discount + tax) * 100) / 100;
      return { items, subtotal: Math.round(subtotal * 100) / 100, discount, taxRate, tax, total };
    }
    __name(calcInvoice, "calcInvoice");
    __name2(calcInvoice, "calcInvoice");
    function cleanProject(p, old) {
      const src = p && typeof p === "object" ? p : {};
      return {
        ...old || {},
        title: clean(src.title, 140),
        service: clean(src.service, 100),
        status: PROJECT_STATUSES.includes(src.status) ? src.status : "planning",
        progress: Math.round(num(src.progress, 0, 100)),
        startDate: clean(src.startDate, 10),
        endDate: clean(src.endDate, 10),
        description: cleanMultiline(src.description, 3e3),
        liveUrl: /^https?:\/\//.test(src.liveUrl || "") ? clean(src.liveUrl, 300) : "",
        deliverables: (Array.isArray(src.deliverables) ? src.deliverables : []).slice(0, 50).map((d) => ({ text: clean(d && d.text, 200), done: Boolean(d && d.done) })).filter((d) => d.text),
        updates: (Array.isArray(src.updates) ? src.updates : []).slice(0, 100).map((u) => ({ text: cleanMultiline(u && u.text, 1e3), at: num(u && u.at, 0, 1e14) || Date.now() })).filter((u) => u.text),
        campaigns: (Array.isArray(src.campaigns) ? src.campaigns : []).slice(0, 50).map((c) => ({
          id: clean(c && c.id, 30) || id(),
          name: clean(c && c.name, 120),
          platform: clean(c && c.platform, 40),
          status: ["active", "paused", "ended", "learning"].includes(c && c.status) ? c.status : "active",
          budget: num(c && c.budget),
          spend: num(c && c.spend),
          impressions: Math.round(num(c && c.impressions)),
          clicks: Math.round(num(c && c.clicks)),
          leads: Math.round(num(c && c.leads)),
          conversions: Math.round(num(c && c.conversions)),
          revenue: num(c && c.revenue),
          updatedAt: num(c && c.updatedAt, 0, 1e14) || Date.now()
        })).filter((c) => c.name),
        showAds: Boolean(src.showAds),
        visible: src.visible !== false,
        adminNotes: cleanMultiline(src.adminNotes, 2e3)
      };
    }
    __name(cleanProject, "cleanProject");
    __name2(cleanProject, "cleanProject");
    function cleanLedger(e) {
      const src = e && typeof e === "object" ? e : {};
      return {
        date: /^\d{4}-\d{2}-\d{2}$/.test(src.date) ? src.date : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
        type: src.type === "expense" ? "expense" : "income",
        category: clean(src.category, 60) || "General",
        amount: Math.round(num(src.amount, 0, 1e11) * 100) / 100,
        mode: PAY_MODES.includes(src.mode) ? src.mode : "UPI",
        party: clean(src.party, 120),
        note: cleanMultiline(src.note, 500),
        ref: clean(src.ref, 80),
        gst: Math.round(num(src.gst, 0, 1e10) * 100) / 100
      };
    }
    __name(cleanLedger, "cleanLedger");
    __name2(cleanLedger, "cleanLedger");
    async function ledgerFromInvoice(inv) {
      const exists = await listRec("ledger", (e) => e.invoiceId === inv.id);
      if (exists.length) return;
      await putRec("ledger", {
        id: id(),
        date: new Date(inv.paidAt || Date.now()).toISOString().slice(0, 10),
        type: "income",
        category: "Client payment",
        amount: inv.total,
        mode: PAY_MODES.includes(inv.paidVia) ? inv.paidVia : "UPI",
        party: inv.clientName,
        note: `Invoice ${inv.number}`,
        ref: inv.paidRef || "",
        gst: inv.tax || 0,
        invoiceId: inv.id,
        createdAt: Date.now()
      });
    }
    __name(ledgerFromInvoice, "ledgerFromInvoice");
    __name2(ledgerFromInvoice, "ledgerFromInvoice");
    module.exports = async (req, res) => {
      if (req.method !== "POST") return send22(res, 405, { error: "Method not allowed" });
      if (!sameOrigin(req)) return send22(res, 403, { error: "Forbidden" });
      const b = readBody(req);
      const action = String(b.action || "");
      if (action === "login") {
        if (!process.env.ADMIN_PASSWORD) return send22(res, 503, { error: "ADMIN_PASSWORD is not set in your hosting settings (Vercel or Cloudflare)" });
        if (dbConfigured() && await rateLimited(req, "admin-login", 10, 900).catch(() => false)) return send22(res, 429, { error: "Too many attempts. Wait 15 minutes." });
        if (!checkPassword(b.password)) {
          await new Promise((r) => setTimeout(r, 800));
          return send22(res, 401, { error: "Wrong password" });
        }
        return send22(res, 200, { token: createToken(), dbConfigured: dbConfigured() });
      }
      if (!isAdmin(req)) return send22(res, 401, { error: "Not logged in" });
      if (action === "status") return send22(res, 200, { dbConfigured: dbConfigured() });
      if (!dbConfigured()) return send22(res, 503, { error: "Database not connected. Add Upstash Redis in Vercel \u2192 Storage." });
      try {
        const rid = clean(b.id, 40);
        switch (action) {
          // ---------- badges ----------
          case "badges": {
            const [leads, meetings, requests, invoices, reviews, chats] = await Promise.all([
              listRec("leads", (l) => l.status === "new"),
              listRec("meetings", (m) => m.status === "pending"),
              listRec("requests", (r) => r.status === "new"),
              listRec("invoices", (i) => i.status === "verifying"),
              listRec("reviews", (r) => !r.approved),
              redis(["HVALS", "chatmeta"])
            ]);
            const unread = (chats || []).map((c) => JSON.parse(c)).reduce((s, c) => s + (c.unreadAdmin || 0), 0);
            return send22(res, 200, { leads: leads.length, meetings: meetings.length, requests: requests.length, invoices: invoices.length, reviews: reviews.length, chats: unread });
          }
          // ---------- leads ----------
          case "leads.list":
            return send22(res, 200, { leads: await listRec("leads") });
          case "lead.update": {
            const patch = {};
            if (b.status !== void 0) {
              if (!LEAD_STATUSES.includes(b.status)) return send22(res, 400, { error: "Bad status" });
              patch.status = b.status;
            }
            if (b.notes !== void 0) patch.notes = cleanMultiline(b.notes, 2e3);
            const lead = await updateRec("leads", rid, patch);
            return lead ? send22(res, 200, { lead }) : send22(res, 404, { error: "Lead not found" });
          }
          case "lead.delete":
            await delRec("leads", rid);
            return send22(res, 200, { ok: true });
          // ---------- reviews ----------
          case "reviews.list":
            return send22(res, 200, { reviews: await listRec("reviews") });
          case "review.update": {
            const r = await updateRec("reviews", rid, { approved: Boolean(b.approved) });
            return r ? send22(res, 200, { review: r }) : send22(res, 404, { error: "Review not found" });
          }
          case "review.delete":
            await delRec("reviews", rid);
            return send22(res, 200, { ok: true });
          // ---------- site content & settings ----------
          case "content.get":
            return send22(res, 200, { content: await getContent() });
          case "content.save": {
            const content = cleanContent(b.content);
            await redis(["SET", "site:content", JSON.stringify(content)]);
            return send22(res, 200, { content });
          }
          case "settings.get":
            return send22(res, 200, { settings: await getSettings() });
          case "settings.save": {
            const settings = cleanSettings(b.settings);
            await redis(["SET", "site:settings", JSON.stringify(settings)]);
            return send22(res, 200, { settings });
          }
          // ---------- clients ----------
          case "clients.list": {
            const [users, projects, invoices] = await Promise.all([listRec("users"), listRec("projects"), listRec("invoices")]);
            return send22(res, 200, {
              clients: users.map((u) => ({
                ...publicUser(u),
                projects: projects.filter((p) => p.userId === u.id).length,
                due: invoices.filter((i) => i.userId === u.id && (i.status === "due" || i.status === "verifying")).reduce((s, i) => s + i.total, 0),
                paid: invoices.filter((i) => i.userId === u.id && i.status === "paid").reduce((s, i) => s + i.total, 0)
              }))
            });
          }
          case "client.get": {
            const u = await getRec("users", rid);
            if (!u) return send22(res, 404, { error: "Client not found" });
            const own = /* @__PURE__ */ __name2((x) => x.userId === u.id, "own");
            const [projects, invoices, meetings, requests] = await Promise.all([listRec("projects", own), listRec("invoices", own), listRec("meetings", (m) => own(m) || m.email === u.email), listRec("requests", own)]);
            return send22(res, 200, { client: publicUser(u), projects, invoices, meetings, requests });
          }
          case "client.create": {
            const email = clean(b.email, 160).toLowerCase();
            if (!EMAIL_RE.test(email)) return send22(res, 400, { error: "Valid email required" });
            const temp = crypto.randomBytes(6).toString("base64url");
            const uid = id();
            if (!await redis(["HSETNX", "useremail", email, uid])) return send22(res, 409, { error: "A client with this email already exists" });
            const u = { id: uid, email, passHash: hashPassword(temp), name: clean(b.name, 100) || email, phone: clean(b.phone, 30), age: null, gender: "", city: clean(b.city, 80), country: clean(b.country, 80) || "India", occupation: "", business: clean(b.business, 160), industry: "", turnover: "", website: "", status: "active", notes: "", createdAt: Date.now(), createdBy: "admin" };
            await putRec("users", u);
            return send22(res, 200, { client: publicUser(u), tempPassword: temp });
          }
          case "client.update": {
            const patch = {};
            if (b.status !== void 0) patch.status = b.status === "suspended" ? "suspended" : "active";
            if (b.notes !== void 0) patch.notes = cleanMultiline(b.notes, 3e3);
            const u = await updateRec("users", rid, patch);
            return u ? send22(res, 200, { client: publicUser(u) }) : send22(res, 404, { error: "Client not found" });
          }
          case "client.resetPassword": {
            const temp = crypto.randomBytes(6).toString("base64url");
            const u = await updateRec("users", rid, { passHash: hashPassword(temp) });
            return u ? send22(res, 200, { tempPassword: temp }) : send22(res, 404, { error: "Client not found" });
          }
          case "client.delete": {
            const u = await getRec("users", rid);
            if (!u) return send22(res, 404, { error: "Client not found" });
            await redis(["HDEL", "useremail", u.email]);
            await delRec("users", u.id);
            await redis(["DEL", `chat:${u.id}`]);
            await redis(["HDEL", "chatmeta", u.id]);
            return send22(res, 200, { ok: true });
          }
          // ---------- meetings ----------
          case "meetings.list":
            return send22(res, 200, { meetings: await listRec("meetings") });
          case "meeting.update": {
            const m = await getRec("meetings", rid);
            if (!m) return send22(res, 404, { error: "Meeting not found" });
            if (b.status !== void 0) {
              if (!MEETING_STATUSES.includes(b.status)) return send22(res, 400, { error: "Bad status" });
              m.status = b.status;
            }
            if (b.meetLink !== void 0) {
              const link = clean(b.meetLink, 300);
              if (link && !/^https:\/\//.test(link)) return send22(res, 400, { error: "Meeting link must start with https://" });
              m.meetLink = link;
            }
            if (b.adminNote !== void 0) m.adminNote = cleanMultiline(b.adminNote, 1e3);
            if (b.date && b.time && /^\d{4}-\d{2}-\d{2}$/.test(b.date) && /^\d{2}:\d{2}$/.test(b.time) && (b.date !== m.date || b.time !== m.time)) {
              await redis(["DEL", `mlock:${m.date}:${m.time}`]);
              m.date = b.date;
              m.time = b.time;
              await redis(["SET", `mlock:${m.date}:${m.time}`, m.id, "EX", String(60 * 60 * 24 * 90)]);
            }
            if (m.status === "cancelled") await redis(["DEL", `mlock:${m.date}:${m.time}`]);
            m.updatedAt = Date.now();
            await putRec("meetings", m);
            return send22(res, 200, { meeting: m });
          }
          case "meeting.delete": {
            const m = await getRec("meetings", rid);
            if (m) {
              await redis(["DEL", `mlock:${m.date}:${m.time}`]);
              await delRec("meetings", rid);
            }
            return send22(res, 200, { ok: true });
          }
          // ---------- service requests ----------
          case "requests.list":
            return send22(res, 200, { requests: await listRec("requests") });
          case "request.update": {
            const patch = {};
            if (b.status !== void 0) {
              if (!REQUEST_STATUSES.includes(b.status)) return send22(res, 400, { error: "Bad status" });
              patch.status = b.status;
            }
            if (b.adminNote !== void 0) patch.adminNote = cleanMultiline(b.adminNote, 2e3);
            const r = await updateRec("requests", rid, patch);
            return r ? send22(res, 200, { request: r }) : send22(res, 404, { error: "Request not found" });
          }
          case "request.delete":
            await delRec("requests", rid);
            return send22(res, 200, { ok: true });
          // ---------- invoices / payment requests ----------
          case "invoices.list":
            return send22(res, 200, { invoices: await listRec("invoices") });
          case "invoice.save": {
            const src = b.invoice || {};
            const u = await getRec("users", clean(src.userId, 40));
            if (!u) return send22(res, 400, { error: "Choose a client" });
            const settings = await getSettings();
            const old = src.id ? await getRec("invoices", clean(src.id, 40)) : null;
            const totals = calcInvoice({ ...src, taxRate: src.taxRate ?? settings.invoice.taxRate });
            if (!totals.items.length) return send22(res, 400, { error: "Add at least one item" });
            let number = old && old.number;
            if (!number) {
              const seq = await redis(["INCR", "invoice:seq"]);
              number = `${settings.invoice.prefix}-${(/* @__PURE__ */ new Date()).getFullYear()}-${String(seq).padStart(4, "0")}`;
            }
            const status = INVOICE_STATUSES.includes(src.status) ? src.status : "due";
            const inv = {
              ...old || {},
              id: old ? old.id : id(),
              number,
              userId: u.id,
              clientName: u.name,
              clientEmail: u.email,
              clientPhone: u.phone,
              clientBusiness: u.business,
              clientAddress: [u.city, u.country].filter(Boolean).join(", "),
              title: clean(src.title, 140) || "Services",
              ...totals,
              taxLabel: settings.invoice.taxLabel,
              currency: "INR",
              issueDate: /^\d{4}-\d{2}-\d{2}$/.test(src.issueDate) ? src.issueDate : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
              dueDate: /^\d{4}-\d{2}-\d{2}$/.test(src.dueDate) ? src.dueDate : "",
              notes: cleanMultiline(src.notes, 1e3),
              terms: cleanMultiline(src.terms ?? settings.invoice.terms, 800),
              internalNote: cleanMultiline(src.internalNote, 1e3),
              status,
              seller: settings.business,
              createdAt: old ? old.createdAt : Date.now(),
              updatedAt: Date.now()
            };
            if (status === "paid" && !inv.paidAt) {
              inv.paidAt = Date.now();
              inv.paidVia = inv.paidVia || "UPI";
            }
            await putRec("invoices", inv);
            if (inv.status === "paid") await ledgerFromInvoice(inv);
            return send22(res, 200, { invoice: inv });
          }
          case "invoice.status": {
            const inv = await getRec("invoices", rid);
            if (!inv) return send22(res, 404, { error: "Invoice not found" });
            if (!INVOICE_STATUSES.includes(b.status)) return send22(res, 400, { error: "Bad status" });
            inv.status = b.status;
            inv.updatedAt = Date.now();
            if (b.status === "paid") {
              inv.paidAt = Date.now();
              inv.paidVia = PAY_MODES.includes(b.paidVia) ? b.paidVia : inv.claim && inv.claim.method || "UPI";
              inv.paidRef = clean(b.paidRef, 80) || inv.claim && inv.claim.ref || "";
            }
            if (b.status === "due" && inv.claim) inv.claimRejected = { ...inv.claim, at: Date.now() };
            await putRec("invoices", inv);
            if (inv.status === "paid") await ledgerFromInvoice(inv);
            return send22(res, 200, { invoice: inv });
          }
          case "invoice.delete":
            await delRec("invoices", rid);
            return send22(res, 200, { ok: true });
          // ---------- projects & ads ----------
          case "projects.list":
            return send22(res, 200, { projects: await listRec("projects") });
          case "project.save": {
            const src = b.project || {};
            const u = await getRec("users", clean(src.userId, 40));
            if (!u) return send22(res, 400, { error: "Choose a client" });
            const old = src.id ? await getRec("projects", clean(src.id, 40)) : null;
            const p = cleanProject(src, old);
            if (!p.title) return send22(res, 400, { error: "Project title is required" });
            Object.assign(p, { id: old ? old.id : id(), userId: u.id, clientName: u.name, createdAt: old ? old.createdAt : Date.now(), updatedAt: Date.now() });
            await putRec("projects", p);
            return send22(res, 200, { project: p });
          }
          case "project.delete":
            await delRec("projects", rid);
            return send22(res, 200, { ok: true });
          // ---------- live support ----------
          case "chats.list": {
            const all = await redis(["HGETALL", "chatmeta"]) || [];
            const threads = [];
            for (let i = 0; i < all.length; i += 2) threads.push({ userId: all[i], ...JSON.parse(all[i + 1]) });
            threads.sort((a, b2) => (b2.lastAt || 0) - (a.lastAt || 0));
            return send22(res, 200, { threads });
          }
          case "chat.get": {
            const uid = clean(b.userId, 40);
            const after = Math.max(0, Math.floor(num(b.after, 0, 1e9)));
            const raw = await redis(["LRANGE", `chat:${uid}`, String(after), "-1"]) || [];
            const metaRaw = await redis(["HGET", "chatmeta", uid]);
            if (metaRaw) {
              const m = JSON.parse(metaRaw);
              if (m.unreadAdmin) {
                m.unreadAdmin = 0;
                await redis(["HSET", "chatmeta", uid, JSON.stringify(m)]);
              }
            }
            return send22(res, 200, { messages: raw.map((x) => JSON.parse(x)), next: after + raw.length });
          }
          case "chat.send": {
            const uid = clean(b.userId, 40);
            const u = await getRec("users", uid);
            if (!u) return send22(res, 404, { error: "Client not found" });
            const text = cleanMultiline(b.text, 2e3);
            if (!text) return send22(res, 400, { error: "Message is empty" });
            const msg = { from: "admin", text, at: Date.now() };
            await redis(["RPUSH", `chat:${uid}`, JSON.stringify(msg)]);
            await redis(["LTRIM", `chat:${uid}`, "-1000", "-1"]);
            const metaRaw = await redis(["HGET", "chatmeta", uid]);
            const meta = metaRaw ? JSON.parse(metaRaw) : { unreadAdmin: 0, unreadClient: 0 };
            Object.assign(meta, { name: u.name, email: u.email, lastText: text.slice(0, 120), lastAt: msg.at, lastFrom: "admin", unreadClient: (meta.unreadClient || 0) + 1 });
            await redis(["HSET", "chatmeta", uid, JSON.stringify(meta)]);
            return send22(res, 200, { message: msg });
          }
          // ---------- accounts (hisab book) ----------
          case "ledger.list":
            return send22(res, 200, { entries: await listRec("ledger") });
          case "ledger.save": {
            const src = b.entry || {};
            const old = src.id ? await getRec("ledger", clean(src.id, 40)) : null;
            const e = { ...old || {}, ...cleanLedger(src), id: old ? old.id : id(), createdAt: old ? old.createdAt : Date.now(), updatedAt: Date.now() };
            if (!e.amount) return send22(res, 400, { error: "Enter an amount" });
            await putRec("ledger", e);
            return send22(res, 200, { entry: e });
          }
          case "ledger.delete":
            await delRec("ledger", rid);
            return send22(res, 200, { ok: true });
          default:
            return send22(res, 400, { error: "Unknown action" });
        }
      } catch (e) {
        return send22(res, 500, { error: "Server error: " + e.message });
      }
    };
  }
});
async function onRequest({ request, env: env22, params }) {
  globalThis.process = globalThis.process || { env: {} };
  process.env = process.env || {};
  for (const [k, v] of Object.entries(env22 || {})) if (typeof v === "string") process.env[k] = v;
  const name = [].concat(params.path || [])[0] || "";
  const handler = HANDLERS[name];
  if (!handler) return json(404, { error: "Not found" });
  const url = new URL(request.url);
  const headers = {};
  request.headers.forEach((v, k) => {
    headers[k.toLowerCase()] = v;
  });
  headers.host = url.host;
  headers["x-forwarded-for"] = request.headers.get("cf-connecting-ip") || headers["x-forwarded-for"] || "";
  let body = "";
  if (request.method !== "GET" && request.method !== "HEAD") {
    body = await request.text();
    if (body.length > MAX_BODY) return json(413, { error: "Request too large" });
  }
  const req = { method: request.method, url: url.pathname + url.search, headers, query: Object.fromEntries(url.searchParams), body };
  let status = 200;
  let payload = "";
  const out = new Headers();
  const res = {
    setHeader(k, v) {
      if (k.toLowerCase() === "set-cookie") [].concat(v).forEach((c) => out.append("Set-Cookie", c));
      else out.set(k, String(v));
      return res;
    },
    status(code) {
      status = code;
      return res;
    },
    json(data) {
      out.set("Content-Type", "application/json; charset=utf-8");
      payload = JSON.stringify(data);
      return res;
    },
    end(data) {
      if (data != null) payload = String(data);
      return res;
    }
  };
  try {
    await handler(req, res);
  } catch (e) {
    return json(500, { error: "Server error" });
  }
  return new Response(payload, { status, headers: out });
}
__name(onRequest, "onRequest");
function json(status, data) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}
__name(json, "json");
var import_public;
var import_auth;
var import_client;
var import_admin;
var HANDLERS;
var MAX_BODY;
var init_path = __esm({
  "api/[[path]].js"() {
    init_functionsRoutes_0_09327494179220475();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
    init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
    init_performance2();
    import_public = __toESM(require_public());
    import_auth = __toESM(require_auth());
    import_client = __toESM(require_client());
    import_admin = __toESM(require_admin());
    HANDLERS = { public: import_public.default, auth: import_auth.default, client: import_client.default, admin: import_admin.default };
    MAX_BODY = 256 * 1024;
    __name2(onRequest, "onRequest");
    __name2(json, "json");
  }
});
var routes;
var init_functionsRoutes_0_09327494179220475 = __esm({
  "../.wrangler/tmp/pages-E664Ut/functionsRoutes-0.09327494179220475.mjs"() {
    init_path();
    routes = [
      {
        routePath: "/api/:path*",
        mountPath: "/api",
        method: "",
        middlewares: [],
        modules: [onRequest]
      }
    ];
  }
});
init_functionsRoutes_0_09327494179220475();
init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
init_performance2();
init_functionsRoutes_0_09327494179220475();
init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
init_performance2();
init_functionsRoutes_0_09327494179220475();
init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
init_performance2();
init_functionsRoutes_0_09327494179220475();
init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
init_performance2();
function lexer(str) {
  var tokens = [];
  var i = 0;
  while (i < str.length) {
    var char = str[i];
    if (char === "*" || char === "+" || char === "?") {
      tokens.push({ type: "MODIFIER", index: i, value: str[i++] });
      continue;
    }
    if (char === "\\") {
      tokens.push({ type: "ESCAPED_CHAR", index: i++, value: str[i++] });
      continue;
    }
    if (char === "{") {
      tokens.push({ type: "OPEN", index: i, value: str[i++] });
      continue;
    }
    if (char === "}") {
      tokens.push({ type: "CLOSE", index: i, value: str[i++] });
      continue;
    }
    if (char === ":") {
      var name = "";
      var j = i + 1;
      while (j < str.length) {
        var code = str.charCodeAt(j);
        if (
          // `0-9`
          code >= 48 && code <= 57 || // `A-Z`
          code >= 65 && code <= 90 || // `a-z`
          code >= 97 && code <= 122 || // `_`
          code === 95
        ) {
          name += str[j++];
          continue;
        }
        break;
      }
      if (!name)
        throw new TypeError("Missing parameter name at ".concat(i));
      tokens.push({ type: "NAME", index: i, value: name });
      i = j;
      continue;
    }
    if (char === "(") {
      var count32 = 1;
      var pattern = "";
      var j = i + 1;
      if (str[j] === "?") {
        throw new TypeError('Pattern cannot start with "?" at '.concat(j));
      }
      while (j < str.length) {
        if (str[j] === "\\") {
          pattern += str[j++] + str[j++];
          continue;
        }
        if (str[j] === ")") {
          count32--;
          if (count32 === 0) {
            j++;
            break;
          }
        } else if (str[j] === "(") {
          count32++;
          if (str[j + 1] !== "?") {
            throw new TypeError("Capturing groups are not allowed at ".concat(j));
          }
        }
        pattern += str[j++];
      }
      if (count32)
        throw new TypeError("Unbalanced pattern at ".concat(i));
      if (!pattern)
        throw new TypeError("Missing pattern at ".concat(i));
      tokens.push({ type: "PATTERN", index: i, value: pattern });
      i = j;
      continue;
    }
    tokens.push({ type: "CHAR", index: i, value: str[i++] });
  }
  tokens.push({ type: "END", index: i, value: "" });
  return tokens;
}
__name(lexer, "lexer");
__name2(lexer, "lexer");
function parse(str, options) {
  if (options === void 0) {
    options = {};
  }
  var tokens = lexer(str);
  var _a = options.prefixes, prefixes = _a === void 0 ? "./" : _a, _b = options.delimiter, delimiter = _b === void 0 ? "/#?" : _b;
  var result = [];
  var key = 0;
  var i = 0;
  var path = "";
  var tryConsume = /* @__PURE__ */ __name2(function(type) {
    if (i < tokens.length && tokens[i].type === type)
      return tokens[i++].value;
  }, "tryConsume");
  var mustConsume = /* @__PURE__ */ __name2(function(type) {
    var value2 = tryConsume(type);
    if (value2 !== void 0)
      return value2;
    var _a2 = tokens[i], nextType = _a2.type, index = _a2.index;
    throw new TypeError("Unexpected ".concat(nextType, " at ").concat(index, ", expected ").concat(type));
  }, "mustConsume");
  var consumeText = /* @__PURE__ */ __name2(function() {
    var result2 = "";
    var value2;
    while (value2 = tryConsume("CHAR") || tryConsume("ESCAPED_CHAR")) {
      result2 += value2;
    }
    return result2;
  }, "consumeText");
  var isSafe = /* @__PURE__ */ __name2(function(value2) {
    for (var _i = 0, delimiter_1 = delimiter; _i < delimiter_1.length; _i++) {
      var char2 = delimiter_1[_i];
      if (value2.indexOf(char2) > -1)
        return true;
    }
    return false;
  }, "isSafe");
  var safePattern = /* @__PURE__ */ __name2(function(prefix2) {
    var prev = result[result.length - 1];
    var prevText = prefix2 || (prev && typeof prev === "string" ? prev : "");
    if (prev && !prevText) {
      throw new TypeError('Must have text between two parameters, missing text after "'.concat(prev.name, '"'));
    }
    if (!prevText || isSafe(prevText))
      return "[^".concat(escapeString(delimiter), "]+?");
    return "(?:(?!".concat(escapeString(prevText), ")[^").concat(escapeString(delimiter), "])+?");
  }, "safePattern");
  while (i < tokens.length) {
    var char = tryConsume("CHAR");
    var name = tryConsume("NAME");
    var pattern = tryConsume("PATTERN");
    if (name || pattern) {
      var prefix = char || "";
      if (prefixes.indexOf(prefix) === -1) {
        path += prefix;
        prefix = "";
      }
      if (path) {
        result.push(path);
        path = "";
      }
      result.push({
        name: name || key++,
        prefix,
        suffix: "",
        pattern: pattern || safePattern(prefix),
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    var value = char || tryConsume("ESCAPED_CHAR");
    if (value) {
      path += value;
      continue;
    }
    if (path) {
      result.push(path);
      path = "";
    }
    var open = tryConsume("OPEN");
    if (open) {
      var prefix = consumeText();
      var name_1 = tryConsume("NAME") || "";
      var pattern_1 = tryConsume("PATTERN") || "";
      var suffix = consumeText();
      mustConsume("CLOSE");
      result.push({
        name: name_1 || (pattern_1 ? key++ : ""),
        pattern: name_1 && !pattern_1 ? safePattern(prefix) : pattern_1,
        prefix,
        suffix,
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    mustConsume("END");
  }
  return result;
}
__name(parse, "parse");
__name2(parse, "parse");
function match(str, options) {
  var keys = [];
  var re = pathToRegexp(str, keys, options);
  return regexpToFunction(re, keys, options);
}
__name(match, "match");
__name2(match, "match");
function regexpToFunction(re, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.decode, decode = _a === void 0 ? function(x) {
    return x;
  } : _a;
  return function(pathname) {
    var m = re.exec(pathname);
    if (!m)
      return false;
    var path = m[0], index = m.index;
    var params = /* @__PURE__ */ Object.create(null);
    var _loop_1 = /* @__PURE__ */ __name2(function(i2) {
      if (m[i2] === void 0)
        return "continue";
      var key = keys[i2 - 1];
      if (key.modifier === "*" || key.modifier === "+") {
        params[key.name] = m[i2].split(key.prefix + key.suffix).map(function(value) {
          return decode(value, key);
        });
      } else {
        params[key.name] = decode(m[i2], key);
      }
    }, "_loop_1");
    for (var i = 1; i < m.length; i++) {
      _loop_1(i);
    }
    return { path, index, params };
  };
}
__name(regexpToFunction, "regexpToFunction");
__name2(regexpToFunction, "regexpToFunction");
function escapeString(str) {
  return str.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
}
__name(escapeString, "escapeString");
__name2(escapeString, "escapeString");
function flags(options) {
  return options && options.sensitive ? "" : "i";
}
__name(flags, "flags");
__name2(flags, "flags");
function regexpToRegexp(path, keys) {
  if (!keys)
    return path;
  var groupsRegex = /\((?:\?<(.*?)>)?(?!\?)/g;
  var index = 0;
  var execResult = groupsRegex.exec(path.source);
  while (execResult) {
    keys.push({
      // Use parenthesized substring match if available, index otherwise
      name: execResult[1] || index++,
      prefix: "",
      suffix: "",
      modifier: "",
      pattern: ""
    });
    execResult = groupsRegex.exec(path.source);
  }
  return path;
}
__name(regexpToRegexp, "regexpToRegexp");
__name2(regexpToRegexp, "regexpToRegexp");
function arrayToRegexp(paths, keys, options) {
  var parts = paths.map(function(path) {
    return pathToRegexp(path, keys, options).source;
  });
  return new RegExp("(?:".concat(parts.join("|"), ")"), flags(options));
}
__name(arrayToRegexp, "arrayToRegexp");
__name2(arrayToRegexp, "arrayToRegexp");
function stringToRegexp(path, keys, options) {
  return tokensToRegexp(parse(path, options), keys, options);
}
__name(stringToRegexp, "stringToRegexp");
__name2(stringToRegexp, "stringToRegexp");
function tokensToRegexp(tokens, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.strict, strict = _a === void 0 ? false : _a, _b = options.start, start = _b === void 0 ? true : _b, _c = options.end, end = _c === void 0 ? true : _c, _d = options.encode, encode = _d === void 0 ? function(x) {
    return x;
  } : _d, _e = options.delimiter, delimiter = _e === void 0 ? "/#?" : _e, _f = options.endsWith, endsWith = _f === void 0 ? "" : _f;
  var endsWithRe = "[".concat(escapeString(endsWith), "]|$");
  var delimiterRe = "[".concat(escapeString(delimiter), "]");
  var route = start ? "^" : "";
  for (var _i = 0, tokens_1 = tokens; _i < tokens_1.length; _i++) {
    var token = tokens_1[_i];
    if (typeof token === "string") {
      route += escapeString(encode(token));
    } else {
      var prefix = escapeString(encode(token.prefix));
      var suffix = escapeString(encode(token.suffix));
      if (token.pattern) {
        if (keys)
          keys.push(token);
        if (prefix || suffix) {
          if (token.modifier === "+" || token.modifier === "*") {
            var mod = token.modifier === "*" ? "?" : "";
            route += "(?:".concat(prefix, "((?:").concat(token.pattern, ")(?:").concat(suffix).concat(prefix, "(?:").concat(token.pattern, "))*)").concat(suffix, ")").concat(mod);
          } else {
            route += "(?:".concat(prefix, "(").concat(token.pattern, ")").concat(suffix, ")").concat(token.modifier);
          }
        } else {
          if (token.modifier === "+" || token.modifier === "*") {
            throw new TypeError('Can not repeat "'.concat(token.name, '" without a prefix and suffix'));
          }
          route += "(".concat(token.pattern, ")").concat(token.modifier);
        }
      } else {
        route += "(?:".concat(prefix).concat(suffix, ")").concat(token.modifier);
      }
    }
  }
  if (end) {
    if (!strict)
      route += "".concat(delimiterRe, "?");
    route += !options.endsWith ? "$" : "(?=".concat(endsWithRe, ")");
  } else {
    var endToken = tokens[tokens.length - 1];
    var isEndDelimited = typeof endToken === "string" ? delimiterRe.indexOf(endToken[endToken.length - 1]) > -1 : endToken === void 0;
    if (!strict) {
      route += "(?:".concat(delimiterRe, "(?=").concat(endsWithRe, "))?");
    }
    if (!isEndDelimited) {
      route += "(?=".concat(delimiterRe, "|").concat(endsWithRe, ")");
    }
  }
  return new RegExp(route, flags(options));
}
__name(tokensToRegexp, "tokensToRegexp");
__name2(tokensToRegexp, "tokensToRegexp");
function pathToRegexp(path, keys, options) {
  if (path instanceof RegExp)
    return regexpToRegexp(path, keys);
  if (Array.isArray(path))
    return arrayToRegexp(path, keys, options);
  return stringToRegexp(path, keys, options);
}
__name(pathToRegexp, "pathToRegexp");
__name2(pathToRegexp, "pathToRegexp");
var escapeRegex = /[.+?^${}()|[\]\\]/g;
function getOriginalPathPrefix(requestPath, normalizedPrefix) {
  let end = 0;
  for (let index = 0; index < normalizedPrefix.length; index++) {
    end++;
    if (normalizedPrefix[index] === "/") {
      while (requestPath[end] === "/") {
        end++;
      }
    }
  }
  return requestPath.slice(0, end);
}
__name(getOriginalPathPrefix, "getOriginalPathPrefix");
__name2(getOriginalPathPrefix, "getOriginalPathPrefix");
function* executeRequest(request) {
  const requestPath = new URL(request.url).pathname;
  const normalizedRequestPath = requestPath.replace(/\/+/g, "/");
  for (const route of [...routes].reverse()) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath) || routeMatcher(normalizedRequestPath);
    const originalMountMatch = mountMatcher(requestPath);
    const mountMatchResult = originalMountMatch || mountMatcher(normalizedRequestPath);
    if (matchResult && mountMatchResult) {
      const path = originalMountMatch ? originalMountMatch.path : getOriginalPathPrefix(requestPath, mountMatchResult.path);
      for (const handler of route.middlewares.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path
        };
      }
    }
  }
  for (const route of routes) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: true
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult && route.modules.length) {
      for (const handler of route.modules.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: matchResult.path
        };
      }
      break;
    }
  }
}
__name(executeRequest, "executeRequest");
__name2(executeRequest, "executeRequest");
var pages_template_worker_default = {
  async fetch(originalRequest, env22, workerContext) {
    let request = originalRequest;
    const handlerIterator = executeRequest(request);
    let data = {};
    let isFailOpen = false;
    const next = /* @__PURE__ */ __name2(async (input, init) => {
      if (input !== void 0) {
        let url = input;
        if (typeof input === "string") {
          url = new URL(input, request.url).toString();
        }
        request = new Request(url, init);
      }
      const result = handlerIterator.next();
      if (result.done === false) {
        const { handler, params, path } = result.value;
        const context22 = {
          request: new Request(request.clone()),
          functionPath: path,
          next,
          params,
          get data() {
            return data;
          },
          set data(value) {
            if (typeof value !== "object" || value === null) {
              throw new Error("context.data must be an object");
            }
            data = value;
          },
          env: env22,
          waitUntil: workerContext.waitUntil.bind(workerContext),
          passThroughOnException: /* @__PURE__ */ __name2(() => {
            isFailOpen = true;
          }, "passThroughOnException")
        };
        const response = await handler(context22);
        if (!(response instanceof Response)) {
          throw new Error("Your Pages function should return a Response");
        }
        return cloneResponse(response);
      } else if ("ASSETS") {
        const response = await env22["ASSETS"].fetch(request);
        return cloneResponse(response);
      } else {
        const response = await fetch(request);
        return cloneResponse(response);
      }
    }, "next");
    try {
      return await next();
    } catch (error32) {
      if (isFailOpen) {
        const response = await env22["ASSETS"].fetch(request);
        return cloneResponse(response);
      }
      throw error32;
    }
  }
};
var cloneResponse = /* @__PURE__ */ __name2((response) => (
  // https://fetch.spec.whatwg.org/#null-body-status
  new Response(
    [101, 204, 205, 304].includes(response.status) ? null : response.body,
    response
  )
), "cloneResponse");
init_functionsRoutes_0_09327494179220475();
init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
init_performance2();
var drainBody = /* @__PURE__ */ __name2(async (request, env22, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env22);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;
init_functionsRoutes_0_09327494179220475();
init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
init_performance2();
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
__name2(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name2(async (request, env22, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env22);
  } catch (e) {
    const error32 = reduceError(e);
    const body = JSON.stringify(error32);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = pages_template_worker_default;
init_functionsRoutes_0_09327494179220475();
init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_process();
init_virtual_unenv_global_polyfill_cloudflare_unenv_preset_node_console();
init_performance2();
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
__name2(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env22, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env22, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
__name2(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env22, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env22, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");
__name2(__facade_invoke__, "__facade_invoke__");
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  static {
    __name(this, "___Facade_ScheduledController__");
  }
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name2(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name2(function(request, env22, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env22, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env22, ctx) {
      const dispatcher = /* @__PURE__ */ __name2(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env22, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env22, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
__name2(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name2((request, env22, ctx) => {
      this.env = env22;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name2((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
__name2(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;

// ../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody2 = /* @__PURE__ */ __name(async (request, env3, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env3);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default2 = drainBody2;

// ../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError2(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError2(e.cause)
  };
}
__name(reduceError2, "reduceError");
var jsonError2 = /* @__PURE__ */ __name(async (request, env3, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env3);
  } catch (e) {
    const error4 = reduceError2(e);
    const body = JSON.stringify(error4);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default2 = jsonError2;

// .wrangler/tmp/bundle-5JkXSd/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__2 = [
  middleware_ensure_req_body_drained_default2,
  middleware_miniflare3_json_error_default2
];
var middleware_insertion_facade_default2 = middleware_loader_entry_default;

// ../../../tmp/claude-0/-home-user-ashtavakra-cluad/8da27699-f214-5398-8d02-c8f5c6944381/scratchpad/cf/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__2 = [];
function __facade_register__2(...args) {
  __facade_middleware__2.push(...args.flat());
}
__name(__facade_register__2, "__facade_register__");
function __facade_invokeChain__2(request, env3, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__2(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env3, ctx, middlewareCtx);
}
__name(__facade_invokeChain__2, "__facade_invokeChain__");
function __facade_invoke__2(request, env3, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__2(request, env3, ctx, dispatch, [
    ...__facade_middleware__2,
    finalMiddleware
  ]);
}
__name(__facade_invoke__2, "__facade_invoke__");

// .wrangler/tmp/bundle-5JkXSd/middleware-loader.entry.ts
var __Facade_ScheduledController__2 = class ___Facade_ScheduledController__2 {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__2)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler2(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env3, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env3, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env3, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__2(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env3, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__2(request, env3, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler2, "wrapExportedHandler");
function wrapWorkerEntrypoint2(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env3, ctx) => {
      this.env = env3;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__2(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__2(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint2, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY2;
if (typeof middleware_insertion_facade_default2 === "object") {
  WRAPPED_ENTRY2 = wrapExportedHandler2(middleware_insertion_facade_default2);
} else if (typeof middleware_insertion_facade_default2 === "function") {
  WRAPPED_ENTRY2 = wrapWorkerEntrypoint2(middleware_insertion_facade_default2);
}
var middleware_loader_entry_default2 = WRAPPED_ENTRY2;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__2 as __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default2 as default
};
//# sourceMappingURL=functionsWorker-0.6446857333934184.js.map
