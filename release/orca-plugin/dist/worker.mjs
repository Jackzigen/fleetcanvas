// FleetCanvas Orca Plugin Worker (Manifest v2, unminified ESM bundle; source in orca-plugin/src/worker.ts)
import { createRequire as __fcCreateRequire } from 'node:module';
const require = __fcCreateRequire(import.meta.url);
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
  get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
}) : x)(function(x) {
  if (typeof require !== "undefined") return require.apply(this, arguments);
  throw Error('Dynamic require of "' + x + '" is not supported');
});
var __commonJS = (cb, mod) => function __require2() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// ../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/constants.js
var require_constants = __commonJS({
  "../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/constants.js"(exports, module) {
    "use strict";
    var BINARY_TYPES = ["nodebuffer", "arraybuffer", "fragments"];
    var hasBlob = typeof Blob !== "undefined";
    if (hasBlob) BINARY_TYPES.push("blob");
    module.exports = {
      BINARY_TYPES,
      CLOSE_TIMEOUT: 3e4,
      EMPTY_BUFFER: Buffer.alloc(0),
      GUID: "258EAFA5-E914-47DA-95CA-C5AB0DC85B11",
      hasBlob,
      kForOnEventAttribute: Symbol("kIsForOnEventAttribute"),
      kListener: Symbol("kListener"),
      kStatusCode: Symbol("status-code"),
      kWebSocket: Symbol("websocket"),
      NOOP: () => {
      }
    };
  }
});

// ../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/buffer-util.js
var require_buffer_util = __commonJS({
  "../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/buffer-util.js"(exports, module) {
    "use strict";
    var { websocketMask, websocketUnmask } = __require("http");
    var {
      types: { isAnyArrayBuffer }
    } = __require("util");
    var { EMPTY_BUFFER } = require_constants();
    var FastBuffer = Buffer[Symbol.species];
    function concat(list, totalLength) {
      if (list.length === 0) return EMPTY_BUFFER;
      if (list.length === 1) return list[0];
      const target = Buffer.allocUnsafe(totalLength);
      let offset = 0;
      for (let i = 0; i < list.length; i++) {
        const buf = list[i];
        target.set(buf, offset);
        offset += buf.length;
      }
      if (offset < totalLength) {
        return new FastBuffer(target.buffer, target.byteOffset, offset);
      }
      return target;
    }
    function concatSlow(list, totalLength) {
      if (list.length === 0) return EMPTY_BUFFER;
      if (list.length === 1) {
        const buf = list[0];
        if (buf.length === buf.buffer.byteLength) return buf;
        const target2 = Buffer.allocUnsafeSlow(buf.length);
        target2.set(buf);
        return target2;
      }
      const target = Buffer.allocUnsafeSlow(totalLength);
      let offset = 0;
      for (let i = 0; i < list.length; i++) {
        const buf = list[i];
        target.set(buf, offset);
        offset += buf.length;
      }
      if (offset < totalLength) {
        return new FastBuffer(target.buffer, target.byteOffset, offset);
      }
      return target;
    }
    function _mask(source, mask, output, offset, length) {
      for (let i = 0; i < length; i++) {
        output[offset + i] = source[i] ^ mask[i & 3];
      }
    }
    function _unmask(buffer, mask) {
      for (let i = 0; i < buffer.length; i++) {
        buffer[i] ^= mask[i & 3];
      }
    }
    function toArrayBuffer(buf) {
      if (buf.length === buf.buffer.byteLength) {
        return buf.buffer;
      }
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
    }
    function toBuffer(data) {
      toBuffer.readOnly = true;
      if (Buffer.isBuffer(data)) return data;
      let buf;
      if (isAnyArrayBuffer(data)) {
        buf = new FastBuffer(data);
      } else if (ArrayBuffer.isView(data)) {
        buf = new FastBuffer(data.buffer, data.byteOffset, data.byteLength);
      } else {
        buf = Buffer.from(data);
        toBuffer.readOnly = false;
      }
      return buf;
    }
    module.exports = {
      concat,
      concatSlow,
      mask: _mask,
      toArrayBuffer,
      toBuffer,
      unmask: _unmask
    };
    if (websocketMask) {
      module.exports.mask = function(source, mask, output, offset, length) {
        if (length < 24) _mask(source, mask, output, offset, length);
        else websocketMask(source, mask, output, offset, length);
      };
      module.exports.unmask = function(buffer, mask) {
        if (buffer.length < 24) _unmask(buffer, mask);
        else websocketUnmask(buffer, mask);
      };
    } else if (!process.env.WS_NO_BUFFER_UTIL) {
      try {
        const bufferUtil = __require("bufferutil");
        module.exports.mask = function(source, mask, output, offset, length) {
          if (length < 48) _mask(source, mask, output, offset, length);
          else bufferUtil.mask(source, mask, output, offset, length);
        };
        module.exports.unmask = function(buffer, mask) {
          if (buffer.length < 32) _unmask(buffer, mask);
          else bufferUtil.unmask(buffer, mask);
        };
      } catch (e) {
      }
    }
  }
});

// ../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/limiter.js
var require_limiter = __commonJS({
  "../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/limiter.js"(exports, module) {
    "use strict";
    var kDone = Symbol("kDone");
    var kRun = Symbol("kRun");
    var Limiter = class {
      /**
       * Creates a new `Limiter`.
       *
       * @param {Number} [concurrency=Infinity] The maximum number of jobs allowed
       *     to run concurrently
       */
      constructor(concurrency) {
        this[kDone] = () => {
          this.pending--;
          this[kRun]();
        };
        this.concurrency = concurrency || Infinity;
        this.jobs = [];
        this.pending = 0;
      }
      /**
       * Adds a job to the queue.
       *
       * @param {Function} job The job to run
       * @public
       */
      add(job) {
        this.jobs.push(job);
        this[kRun]();
      }
      /**
       * Removes a job from the queue and runs it if possible.
       *
       * @private
       */
      [kRun]() {
        if (this.pending === this.concurrency) return;
        if (this.jobs.length) {
          const job = this.jobs.shift();
          this.pending++;
          job(this[kDone]);
        }
      }
    };
    module.exports = Limiter;
  }
});

// ../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/permessage-deflate.js
var require_permessage_deflate = __commonJS({
  "../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/permessage-deflate.js"(exports, module) {
    "use strict";
    var zlib = __require("zlib");
    var bufferUtil = require_buffer_util();
    var Limiter = require_limiter();
    var { kStatusCode } = require_constants();
    var FastBuffer = Buffer[Symbol.species];
    var TRAILER = Buffer.from([0, 0, 255, 255]);
    var kPerMessageDeflate = Symbol("permessage-deflate");
    var kTotalLength = Symbol("total-length");
    var kCallback = Symbol("callback");
    var kBuffers = Symbol("buffers");
    var kError = Symbol("error");
    var windowBitsRegex = /^(?:[89]|1[0-5])$/;
    var zlibLimiter;
    var PerMessageDeflate2 = class {
      /**
       * Creates a PerMessageDeflate instance.
       *
       * @param {Object} [options] Configuration options
       * @param {(Boolean|Number)} [options.clientMaxWindowBits] Advertise support
       *     for, or request, a custom client window size
       * @param {Boolean} [options.clientNoContextTakeover=false] Advertise/
       *     acknowledge disabling of client context takeover
       * @param {Number} [options.concurrencyLimit=10] The number of concurrent
       *     calls to zlib
       * @param {Boolean} [options.isServer=false] Create the instance in either
       *     server or client mode
       * @param {Number} [options.maxPayload=0] The maximum allowed message length
       * @param {(Boolean|Number)} [options.serverMaxWindowBits] Request/confirm the
       *     use of a custom server window size
       * @param {Boolean} [options.serverNoContextTakeover=false] Request/accept
       *     disabling of server context takeover
       * @param {Number} [options.threshold=1024] Size (in bytes) below which
       *     messages should not be compressed if context takeover is disabled
       * @param {Object} [options.zlibDeflateOptions] Options to pass to zlib on
       *     deflate
       * @param {Object} [options.zlibInflateOptions] Options to pass to zlib on
       *     inflate
       */
      constructor(options) {
        this._options = options || {};
        this._threshold = this._options.threshold !== void 0 ? this._options.threshold : 1024;
        this._maxPayload = this._options.maxPayload | 0;
        this._isServer = !!this._options.isServer;
        this._deflate = null;
        this._inflate = null;
        this.params = null;
        if (!zlibLimiter) {
          const concurrency = this._options.concurrencyLimit !== void 0 ? this._options.concurrencyLimit : 10;
          zlibLimiter = new Limiter(concurrency);
        }
      }
      /**
       * @type {String}
       */
      static get extensionName() {
        return "permessage-deflate";
      }
      /**
       * Create an extension negotiation offer.
       *
       * @return {Object} Extension parameters
       * @public
       */
      offer() {
        const params = {};
        if (this._options.serverNoContextTakeover) {
          params.server_no_context_takeover = true;
        }
        if (this._options.clientNoContextTakeover) {
          params.client_no_context_takeover = true;
        }
        if (this._options.serverMaxWindowBits) {
          params.server_max_window_bits = this._options.serverMaxWindowBits;
        }
        if (this._options.clientMaxWindowBits) {
          params.client_max_window_bits = this._options.clientMaxWindowBits;
        } else if (this._options.clientMaxWindowBits == null) {
          params.client_max_window_bits = true;
        }
        return params;
      }
      /**
       * Accept an extension negotiation offer/response.
       *
       * @param {Array} configurations The extension negotiation offers/response
       * @return {Object} Accepted configuration
       * @public
       */
      accept(configurations) {
        configurations = this.normalizeParams(configurations);
        this.params = this._isServer ? this.acceptAsServer(configurations) : this.acceptAsClient(configurations);
        return this.params;
      }
      /**
       * Releases all resources used by the extension.
       *
       * @public
       */
      cleanup() {
        if (this._inflate) {
          this._inflate.close();
          this._inflate = null;
        }
        if (this._deflate) {
          const callback = this._deflate[kCallback];
          this._deflate.close();
          this._deflate = null;
          if (callback) {
            callback(
              new Error(
                "The deflate stream was closed while data was being processed"
              )
            );
          }
        }
      }
      /**
       *  Accept an extension negotiation offer.
       *
       * @param {Array} offers The extension negotiation offers
       * @return {Object} Accepted configuration
       * @private
       */
      acceptAsServer(offers) {
        const opts = this._options;
        const accepted = offers.find((params) => {
          if (opts.serverNoContextTakeover === false && params.server_no_context_takeover || params.server_max_window_bits && (opts.serverMaxWindowBits === false || typeof opts.serverMaxWindowBits === "number" && opts.serverMaxWindowBits > params.server_max_window_bits) || typeof opts.clientMaxWindowBits === "number" && (typeof params.client_max_window_bits === "number" ? opts.clientMaxWindowBits > params.client_max_window_bits : !params.client_max_window_bits)) {
            return false;
          }
          return true;
        });
        if (!accepted) {
          throw new Error("None of the extension offers can be accepted");
        }
        if (opts.serverNoContextTakeover) {
          accepted.server_no_context_takeover = true;
        }
        if (opts.clientNoContextTakeover) {
          accepted.client_no_context_takeover = true;
        }
        if (typeof opts.serverMaxWindowBits === "number") {
          accepted.server_max_window_bits = opts.serverMaxWindowBits;
        }
        if (typeof opts.clientMaxWindowBits === "number") {
          accepted.client_max_window_bits = opts.clientMaxWindowBits;
        } else if (accepted.client_max_window_bits === true || opts.clientMaxWindowBits === false) {
          delete accepted.client_max_window_bits;
        }
        return accepted;
      }
      /**
       * Accept the extension negotiation response.
       *
       * @param {Array} response The extension negotiation response
       * @return {Object} Accepted configuration
       * @private
       */
      acceptAsClient(response) {
        const params = response[0];
        if (this._options.clientNoContextTakeover === false && params.client_no_context_takeover) {
          throw new Error('Unexpected parameter "client_no_context_takeover"');
        }
        if (!params.client_max_window_bits) {
          if (typeof this._options.clientMaxWindowBits === "number") {
            params.client_max_window_bits = this._options.clientMaxWindowBits;
          }
        } else if (this._options.clientMaxWindowBits === false || typeof this._options.clientMaxWindowBits === "number" && params.client_max_window_bits > this._options.clientMaxWindowBits) {
          throw new Error(
            'Unexpected or invalid parameter "client_max_window_bits"'
          );
        }
        return params;
      }
      /**
       * Normalize parameters.
       *
       * @param {Array} configurations The extension negotiation offers/response
       * @return {Array} The offers/response with normalized parameters
       * @private
       */
      normalizeParams(configurations) {
        configurations.forEach((params) => {
          Object.keys(params).forEach((key) => {
            let value = params[key];
            if (value.length > 1) {
              throw new Error(`Parameter "${key}" must have only a single value`);
            }
            value = value[0];
            if (key === "client_max_window_bits") {
              if (value !== true) {
                if (!windowBitsRegex.test(value)) {
                  throw new TypeError(
                    `Invalid value for parameter "${key}": ${value}`
                  );
                }
                value = +value;
              } else if (!this._isServer) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
            } else if (key === "server_max_window_bits") {
              if (!windowBitsRegex.test(value)) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
              value = +value;
            } else if (key === "client_no_context_takeover" || key === "server_no_context_takeover") {
              if (value !== true) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
            } else {
              throw new Error(`Unknown parameter "${key}"`);
            }
            params[key] = value;
          });
        });
        return configurations;
      }
      /**
       * Decompress data. Concurrency limited.
       *
       * @param {Buffer} data Compressed data
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @public
       */
      decompress(data, fin, callback) {
        zlibLimiter.add((done) => {
          this._decompress(data, fin, (err, result) => {
            done();
            callback(err, result);
          });
        });
      }
      /**
       * Compress data. Concurrency limited.
       *
       * @param {(Buffer|String)} data Data to compress
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @public
       */
      compress(data, fin, callback) {
        zlibLimiter.add((done) => {
          this._compress(data, fin, (err, result) => {
            done();
            callback(err, result);
          });
        });
      }
      /**
       * Decompress data.
       *
       * @param {Buffer} data Compressed data
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @private
       */
      _decompress(data, fin, callback) {
        const endpoint = this._isServer ? "client" : "server";
        if (!this._inflate) {
          const key = `${endpoint}_max_window_bits`;
          const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
          this._inflate = zlib.createInflateRaw({
            ...this._options.zlibInflateOptions,
            windowBits
          });
          this._inflate[kPerMessageDeflate] = this;
          this._inflate[kTotalLength] = 0;
          this._inflate[kBuffers] = [];
          this._inflate.on("error", inflateOnError);
          this._inflate.on("data", inflateOnData);
        }
        this._inflate[kCallback] = callback;
        this._inflate.write(data);
        if (fin) this._inflate.write(TRAILER);
        this._inflate.flush(() => {
          const err = this._inflate[kError];
          if (err) {
            this._inflate.close();
            this._inflate = null;
            callback(err);
            return;
          }
          const concat = fin ? bufferUtil.concat : bufferUtil.concatSlow;
          const data2 = concat(this._inflate[kBuffers], this._inflate[kTotalLength]);
          if (this._inflate._readableState.endEmitted) {
            this._inflate.close();
            this._inflate = null;
          } else {
            this._inflate[kTotalLength] = 0;
            this._inflate[kBuffers] = [];
            if (fin && this.params[`${endpoint}_no_context_takeover`]) {
              this._inflate.reset();
            }
          }
          callback(null, data2);
        });
      }
      /**
       * Compress data.
       *
       * @param {(Buffer|String)} data Data to compress
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @private
       */
      _compress(data, fin, callback) {
        const endpoint = this._isServer ? "server" : "client";
        if (!this._deflate) {
          const key = `${endpoint}_max_window_bits`;
          const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
          this._deflate = zlib.createDeflateRaw({
            ...this._options.zlibDeflateOptions,
            windowBits
          });
          this._deflate[kTotalLength] = 0;
          this._deflate[kBuffers] = [];
          this._deflate.on("data", deflateOnData);
        }
        this._deflate[kCallback] = callback;
        this._deflate.write(data);
        this._deflate.flush(zlib.Z_SYNC_FLUSH, () => {
          if (!this._deflate) {
            return;
          }
          let data2 = bufferUtil.concat(
            this._deflate[kBuffers],
            this._deflate[kTotalLength]
          );
          if (fin) {
            data2 = new FastBuffer(data2.buffer, data2.byteOffset, data2.length - 4);
          }
          this._deflate[kCallback] = null;
          this._deflate[kTotalLength] = 0;
          this._deflate[kBuffers] = [];
          if (fin && this.params[`${endpoint}_no_context_takeover`]) {
            this._deflate.reset();
          }
          callback(null, data2);
        });
      }
    };
    module.exports = PerMessageDeflate2;
    function deflateOnData(chunk) {
      this[kBuffers].push(chunk);
      this[kTotalLength] += chunk.length;
    }
    function inflateOnData(chunk) {
      this[kTotalLength] += chunk.length;
      if (this[kPerMessageDeflate]._maxPayload < 1 || this[kTotalLength] <= this[kPerMessageDeflate]._maxPayload) {
        this[kBuffers].push(chunk);
        return;
      }
      this[kError] = new RangeError("Max payload size exceeded");
      this[kError].code = "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH";
      this[kError][kStatusCode] = 1009;
      this.removeListener("data", inflateOnData);
      this.reset();
    }
    function inflateOnError(err) {
      this[kPerMessageDeflate]._inflate = null;
      if (this[kError]) {
        this[kCallback](this[kError]);
        return;
      }
      err[kStatusCode] = 1007;
      this[kCallback](err);
    }
  }
});

// ../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/validation.js
var require_validation = __commonJS({
  "../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/validation.js"(exports, module) {
    "use strict";
    var { isUtf8 } = __require("buffer");
    var { hasBlob } = require_constants();
    var tokenChars = [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      // 0 - 15
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      // 16 - 31
      0,
      1,
      0,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      1,
      1,
      0,
      1,
      1,
      0,
      // 32 - 47
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      0,
      0,
      0,
      0,
      // 48 - 63
      0,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      // 64 - 79
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      0,
      1,
      1,
      // 80 - 95
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      // 96 - 111
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      1,
      0,
      1,
      0
      // 112 - 127
    ];
    function isValidStatusCode(code) {
      return code >= 1e3 && code <= 1014 && code !== 1004 && code !== 1005 && code !== 1006 || code >= 3e3 && code <= 4999;
    }
    function _isValidUTF8(buf) {
      const len = buf.length;
      let i = 0;
      while (i < len) {
        if ((buf[i] & 128) === 0) {
          i++;
        } else if ((buf[i] & 224) === 192) {
          if (i + 1 === len || (buf[i + 1] & 192) !== 128 || (buf[i] & 254) === 192) {
            return false;
          }
          i += 2;
        } else if ((buf[i] & 240) === 224) {
          if (i + 2 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || buf[i] === 224 && (buf[i + 1] & 224) === 128 || // Overlong
          buf[i] === 237 && (buf[i + 1] & 224) === 160) {
            return false;
          }
          i += 3;
        } else if ((buf[i] & 248) === 240) {
          if (i + 3 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || (buf[i + 3] & 192) !== 128 || buf[i] === 240 && (buf[i + 1] & 240) === 128 || // Overlong
          buf[i] === 244 && buf[i + 1] > 143 || buf[i] > 244) {
            return false;
          }
          i += 4;
        } else {
          return false;
        }
      }
      return true;
    }
    function isBlob(value) {
      return hasBlob && typeof value === "object" && typeof value.arrayBuffer === "function" && typeof value.type === "string" && typeof value.stream === "function" && (value[Symbol.toStringTag] === "Blob" || value[Symbol.toStringTag] === "File");
    }
    module.exports = {
      isBlob,
      isValidStatusCode,
      isValidUTF8: _isValidUTF8,
      tokenChars
    };
    if (isUtf8) {
      module.exports.isValidUTF8 = function(buf) {
        return buf.length < 24 ? _isValidUTF8(buf) : isUtf8(buf);
      };
    } else if (!process.env.WS_NO_UTF_8_VALIDATE) {
      try {
        const isValidUTF8 = __require("utf-8-validate");
        module.exports.isValidUTF8 = function(buf) {
          return buf.length < 32 ? _isValidUTF8(buf) : isValidUTF8(buf);
        };
      } catch (e) {
      }
    }
  }
});

// ../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/receiver.js
var require_receiver = __commonJS({
  "../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/receiver.js"(exports, module) {
    "use strict";
    var { Writable } = __require("stream");
    var PerMessageDeflate2 = require_permessage_deflate();
    var {
      BINARY_TYPES,
      EMPTY_BUFFER,
      kStatusCode,
      kWebSocket
    } = require_constants();
    var { concat, toArrayBuffer, unmask } = require_buffer_util();
    var { isValidStatusCode, isValidUTF8 } = require_validation();
    var FastBuffer = Buffer[Symbol.species];
    var GET_INFO = 0;
    var GET_PAYLOAD_LENGTH_16 = 1;
    var GET_PAYLOAD_LENGTH_64 = 2;
    var GET_MASK = 3;
    var GET_DATA = 4;
    var INFLATING = 5;
    var DEFER_EVENT = 6;
    var Receiver2 = class extends Writable {
      /**
       * Creates a Receiver instance.
       *
       * @param {Object} [options] Options object
       * @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {String} [options.binaryType=nodebuffer] The type for binary data
       * @param {Object} [options.extensions] An object containing the negotiated
       *     extensions
       * @param {Boolean} [options.isServer=false] Specifies whether to operate in
       *     client or server mode
       * @param {Number} [options.maxBufferedChunks=0] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=0] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=0] The maximum allowed message length
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       */
      constructor(options = {}) {
        super();
        this._allowSynchronousEvents = options.allowSynchronousEvents !== void 0 ? options.allowSynchronousEvents : true;
        this._binaryType = options.binaryType || BINARY_TYPES[0];
        this._extensions = options.extensions || {};
        this._isServer = !!options.isServer;
        this._maxBufferedChunks = options.maxBufferedChunks | 0;
        this._maxFragments = options.maxFragments | 0;
        this._maxPayload = options.maxPayload | 0;
        this._skipUTF8Validation = !!options.skipUTF8Validation;
        this[kWebSocket] = void 0;
        this._bufferedBytes = 0;
        this._buffers = [];
        this._compressed = false;
        this._payloadLength = 0;
        this._mask = void 0;
        this._fragmented = 0;
        this._masked = false;
        this._fin = false;
        this._opcode = 0;
        this._totalPayloadLength = 0;
        this._messageLength = 0;
        this._numFragments = 0;
        this._fragments = [];
        this._errored = false;
        this._loop = false;
        this._state = GET_INFO;
      }
      /**
       * Implements `Writable.prototype._write()`.
       *
       * @param {Buffer} chunk The chunk of data to write
       * @param {String} encoding The character encoding of `chunk`
       * @param {Function} cb Callback
       * @private
       */
      _write(chunk, encoding, cb) {
        if (this._errored || this._opcode === 8 && this._state === GET_INFO) {
          cb();
          return;
        }
        if (this._maxBufferedChunks > 0 && this._buffers.length >= this._maxBufferedChunks) {
          cb(
            this.createError(
              RangeError,
              "Too many buffered chunks",
              false,
              1008,
              "WS_ERR_TOO_MANY_BUFFERED_PARTS"
            )
          );
          return;
        }
        this._bufferedBytes += chunk.length;
        this._buffers.push(chunk);
        this.startLoop(cb);
      }
      /**
       * Consumes `n` bytes from the buffered data.
       *
       * @param {Number} n The number of bytes to consume
       * @return {Buffer} The consumed bytes
       * @private
       */
      consume(n) {
        this._bufferedBytes -= n;
        if (n === this._buffers[0].length) {
          const buf = this._buffers.shift();
          if (!this._fin && !this._compressed && this._state === GET_DATA && buf.length !== buf.buffer.byteLength) {
            const dst2 = Buffer.allocUnsafeSlow(n);
            dst2.set(buf);
            return dst2;
          }
          return buf;
        }
        if (n < this._buffers[0].length) {
          const buf = this._buffers[0];
          this._buffers[0] = new FastBuffer(
            buf.buffer,
            buf.byteOffset + n,
            buf.length - n
          );
          if (!this._fin && !this._compressed && this._state === GET_DATA) {
            const dst2 = Buffer.allocUnsafeSlow(n);
            dst2.set(new Uint8Array(buf.buffer, buf.byteOffset, n));
            return dst2;
          }
          return new FastBuffer(buf.buffer, buf.byteOffset, n);
        }
        let dst;
        if (!this._fin && !this._compressed && this._state === GET_DATA) {
          dst = Buffer.allocUnsafeSlow(n);
        } else {
          dst = Buffer.allocUnsafe(n);
        }
        do {
          const buf = this._buffers[0];
          const offset = dst.length - n;
          if (n >= buf.length) {
            dst.set(this._buffers.shift(), offset);
          } else {
            dst.set(new Uint8Array(buf.buffer, buf.byteOffset, n), offset);
            this._buffers[0] = new FastBuffer(
              buf.buffer,
              buf.byteOffset + n,
              buf.length - n
            );
          }
          n -= buf.length;
        } while (n > 0);
        return dst;
      }
      /**
       * Starts the parsing loop.
       *
       * @param {Function} cb Callback
       * @private
       */
      startLoop(cb) {
        this._loop = true;
        do {
          switch (this._state) {
            case GET_INFO:
              this.getInfo(cb);
              break;
            case GET_PAYLOAD_LENGTH_16:
              this.getPayloadLength16(cb);
              break;
            case GET_PAYLOAD_LENGTH_64:
              this.getPayloadLength64(cb);
              break;
            case GET_MASK:
              this.getMask();
              break;
            case GET_DATA:
              this.getData(cb);
              break;
            case INFLATING:
            case DEFER_EVENT:
              this._loop = false;
              return;
          }
        } while (this._loop);
        if (!this._errored) cb();
      }
      /**
       * Reads the first two bytes of a frame.
       *
       * @param {Function} cb Callback
       * @private
       */
      getInfo(cb) {
        if (this._bufferedBytes < 2) {
          this._loop = false;
          return;
        }
        let buf = this._buffers[0];
        if (buf.length > 2) {
          this._bufferedBytes -= 2;
          this._buffers[0] = new FastBuffer(
            buf.buffer,
            buf.byteOffset + 2,
            buf.length - 2
          );
        } else {
          buf = this.consume(2);
        }
        if ((buf[0] & 48) !== 0) {
          const error = this.createError(
            RangeError,
            "RSV2 and RSV3 must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_RSV_2_3"
          );
          cb(error);
          return;
        }
        const compressed = (buf[0] & 64) === 64;
        if (compressed && !this._extensions[PerMessageDeflate2.extensionName]) {
          const error = this.createError(
            RangeError,
            "RSV1 must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_RSV_1"
          );
          cb(error);
          return;
        }
        this._fin = (buf[0] & 128) === 128;
        this._opcode = buf[0] & 15;
        this._payloadLength = buf[1] & 127;
        if (this._opcode === 0) {
          if (compressed) {
            const error = this.createError(
              RangeError,
              "RSV1 must be clear",
              true,
              1002,
              "WS_ERR_UNEXPECTED_RSV_1"
            );
            cb(error);
            return;
          }
          if (!this._fragmented) {
            const error = this.createError(
              RangeError,
              "invalid opcode 0",
              true,
              1002,
              "WS_ERR_INVALID_OPCODE"
            );
            cb(error);
            return;
          }
          this._opcode = this._fragmented;
        } else if (this._opcode === 1 || this._opcode === 2) {
          if (this._fragmented) {
            const error = this.createError(
              RangeError,
              `invalid opcode ${this._opcode}`,
              true,
              1002,
              "WS_ERR_INVALID_OPCODE"
            );
            cb(error);
            return;
          }
          this._compressed = compressed;
        } else if (this._opcode > 7 && this._opcode < 11) {
          if (!this._fin) {
            const error = this.createError(
              RangeError,
              "FIN must be set",
              true,
              1002,
              "WS_ERR_EXPECTED_FIN"
            );
            cb(error);
            return;
          }
          if (compressed) {
            const error = this.createError(
              RangeError,
              "RSV1 must be clear",
              true,
              1002,
              "WS_ERR_UNEXPECTED_RSV_1"
            );
            cb(error);
            return;
          }
          if (this._payloadLength > 125 || this._opcode === 8 && this._payloadLength === 1) {
            const error = this.createError(
              RangeError,
              `invalid payload length ${this._payloadLength}`,
              true,
              1002,
              "WS_ERR_INVALID_CONTROL_PAYLOAD_LENGTH"
            );
            cb(error);
            return;
          }
        } else {
          const error = this.createError(
            RangeError,
            `invalid opcode ${this._opcode}`,
            true,
            1002,
            "WS_ERR_INVALID_OPCODE"
          );
          cb(error);
          return;
        }
        if (!this._fin && !this._fragmented) this._fragmented = this._opcode;
        this._masked = (buf[1] & 128) === 128;
        if (this._isServer) {
          if (!this._masked) {
            const error = this.createError(
              RangeError,
              "MASK must be set",
              true,
              1002,
              "WS_ERR_EXPECTED_MASK"
            );
            cb(error);
            return;
          }
        } else if (this._masked) {
          const error = this.createError(
            RangeError,
            "MASK must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_MASK"
          );
          cb(error);
          return;
        }
        if (this._payloadLength === 126) this._state = GET_PAYLOAD_LENGTH_16;
        else if (this._payloadLength === 127) this._state = GET_PAYLOAD_LENGTH_64;
        else this.haveLength(cb);
      }
      /**
       * Gets extended payload length (7+16).
       *
       * @param {Function} cb Callback
       * @private
       */
      getPayloadLength16(cb) {
        if (this._bufferedBytes < 2) {
          this._loop = false;
          return;
        }
        this._payloadLength = this.consume(2).readUInt16BE(0);
        this.haveLength(cb);
      }
      /**
       * Gets extended payload length (7+64).
       *
       * @param {Function} cb Callback
       * @private
       */
      getPayloadLength64(cb) {
        if (this._bufferedBytes < 8) {
          this._loop = false;
          return;
        }
        const buf = this.consume(8);
        const num = buf.readUInt32BE(0);
        if (num > Math.pow(2, 53 - 32) - 1) {
          const error = this.createError(
            RangeError,
            "Unsupported WebSocket frame: payload length > 2^53 - 1",
            false,
            1009,
            "WS_ERR_UNSUPPORTED_DATA_PAYLOAD_LENGTH"
          );
          cb(error);
          return;
        }
        this._payloadLength = num * Math.pow(2, 32) + buf.readUInt32BE(4);
        this.haveLength(cb);
      }
      /**
       * Payload length has been read.
       *
       * @param {Function} cb Callback
       * @private
       */
      haveLength(cb) {
        if (this._payloadLength && this._opcode < 8) {
          this._totalPayloadLength += this._payloadLength;
          if (this._totalPayloadLength > this._maxPayload && this._maxPayload > 0) {
            const error = this.createError(
              RangeError,
              "Max payload size exceeded",
              false,
              1009,
              "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"
            );
            cb(error);
            return;
          }
        }
        if (this._masked) this._state = GET_MASK;
        else this._state = GET_DATA;
      }
      /**
       * Reads mask bytes.
       *
       * @private
       */
      getMask() {
        if (this._bufferedBytes < 4) {
          this._loop = false;
          return;
        }
        this._mask = this.consume(4);
        this._state = GET_DATA;
      }
      /**
       * Reads data bytes.
       *
       * @param {Function} cb Callback
       * @private
       */
      getData(cb) {
        let data = EMPTY_BUFFER;
        if (this._payloadLength) {
          if (this._bufferedBytes < this._payloadLength) {
            this._loop = false;
            return;
          }
          data = this.consume(this._payloadLength);
          if (this._masked && (this._mask[0] | this._mask[1] | this._mask[2] | this._mask[3]) !== 0) {
            unmask(data, this._mask);
          }
        }
        this._mask = void 0;
        if (this._opcode > 7) {
          this.controlMessage(data, cb);
          return;
        }
        if (this._maxFragments > 0 && ++this._numFragments > this._maxFragments) {
          const error = this.createError(
            RangeError,
            "Too many message fragments",
            false,
            1008,
            "WS_ERR_TOO_MANY_BUFFERED_PARTS"
          );
          cb(error);
          return;
        }
        if (this._compressed) {
          this._state = INFLATING;
          this.decompress(data, cb);
          return;
        }
        if (data.length) {
          this._messageLength = this._totalPayloadLength;
          this._fragments.push(data);
        }
        this.dataMessage(cb);
      }
      /**
       * Decompresses data.
       *
       * @param {Buffer} data Compressed data
       * @param {Function} cb Callback
       * @private
       */
      decompress(data, cb) {
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        perMessageDeflate.decompress(data, this._fin, (err, buf) => {
          if (err) return cb(err);
          if (buf.length) {
            this._messageLength += buf.length;
            if (this._messageLength > this._maxPayload && this._maxPayload > 0) {
              const error = this.createError(
                RangeError,
                "Max payload size exceeded",
                false,
                1009,
                "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"
              );
              cb(error);
              return;
            }
            this._fragments.push(buf);
          }
          this.dataMessage(cb);
          if (this._state === GET_INFO) this.startLoop(cb);
        });
      }
      /**
       * Handles a data message.
       *
       * @param {Function} cb Callback
       * @private
       */
      dataMessage(cb) {
        if (!this._fin) {
          this._state = GET_INFO;
          return;
        }
        const messageLength = this._messageLength;
        const fragments = this._fragments;
        this._totalPayloadLength = 0;
        this._messageLength = 0;
        this._fragmented = 0;
        this._numFragments = 0;
        this._fragments = [];
        if (this._opcode === 2) {
          let data;
          if (this._binaryType === "nodebuffer") {
            data = concat(fragments, messageLength);
          } else if (this._binaryType === "arraybuffer") {
            data = toArrayBuffer(concat(fragments, messageLength));
          } else if (this._binaryType === "blob") {
            data = new Blob(fragments);
          } else {
            data = fragments;
          }
          if (this._allowSynchronousEvents) {
            this.emit("message", data, true);
            this._state = GET_INFO;
          } else {
            this._state = DEFER_EVENT;
            setImmediate(() => {
              this.emit("message", data, true);
              this._state = GET_INFO;
              this.startLoop(cb);
            });
          }
        } else {
          const buf = concat(fragments, messageLength);
          if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
            const error = this.createError(
              Error,
              "invalid UTF-8 sequence",
              true,
              1007,
              "WS_ERR_INVALID_UTF8"
            );
            cb(error);
            return;
          }
          if (this._state === INFLATING || this._allowSynchronousEvents) {
            this.emit("message", buf, false);
            this._state = GET_INFO;
          } else {
            this._state = DEFER_EVENT;
            setImmediate(() => {
              this.emit("message", buf, false);
              this._state = GET_INFO;
              this.startLoop(cb);
            });
          }
        }
      }
      /**
       * Handles a control message.
       *
       * @param {Buffer} data Data to handle
       * @return {(Error|RangeError|undefined)} A possible error
       * @private
       */
      controlMessage(data, cb) {
        if (this._opcode === 8) {
          if (data.length === 0) {
            this._loop = false;
            this.emit("conclude", 1005, EMPTY_BUFFER);
            this.end();
          } else {
            const code = data.readUInt16BE(0);
            if (!isValidStatusCode(code)) {
              const error = this.createError(
                RangeError,
                `invalid status code ${code}`,
                true,
                1002,
                "WS_ERR_INVALID_CLOSE_CODE"
              );
              cb(error);
              return;
            }
            const buf = new FastBuffer(
              data.buffer,
              data.byteOffset + 2,
              data.length - 2
            );
            if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
              const error = this.createError(
                Error,
                "invalid UTF-8 sequence",
                true,
                1007,
                "WS_ERR_INVALID_UTF8"
              );
              cb(error);
              return;
            }
            this._loop = false;
            this.emit("conclude", code, buf);
            this.end();
          }
          this._state = GET_INFO;
          return;
        }
        if (this._allowSynchronousEvents) {
          this.emit(this._opcode === 9 ? "ping" : "pong", data);
          this._state = GET_INFO;
        } else {
          this._state = DEFER_EVENT;
          setImmediate(() => {
            this.emit(this._opcode === 9 ? "ping" : "pong", data);
            this._state = GET_INFO;
            this.startLoop(cb);
          });
        }
      }
      /**
       * Builds an error object.
       *
       * @param {function(new:Error|RangeError)} ErrorCtor The error constructor
       * @param {String} message The error message
       * @param {Boolean} prefix Specifies whether or not to add a default prefix to
       *     `message`
       * @param {Number} statusCode The status code
       * @param {String} errorCode The exposed error code
       * @return {(Error|RangeError)} The error
       * @private
       */
      createError(ErrorCtor, message, prefix, statusCode, errorCode) {
        this._loop = false;
        this._errored = true;
        const err = new ErrorCtor(
          prefix ? `Invalid WebSocket frame: ${message}` : message
        );
        Error.captureStackTrace(err, this.createError);
        err.code = errorCode;
        err[kStatusCode] = statusCode;
        return err;
      }
    };
    module.exports = Receiver2;
  }
});

// ../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/sender.js
var require_sender = __commonJS({
  "../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/sender.js"(exports, module) {
    "use strict";
    var { Duplex } = __require("stream");
    var { randomFillSync } = __require("crypto");
    var {
      types: { isUint8Array }
    } = __require("util");
    var PerMessageDeflate2 = require_permessage_deflate();
    var { EMPTY_BUFFER, kWebSocket, NOOP } = require_constants();
    var { isBlob, isValidStatusCode } = require_validation();
    var { mask: applyMask, toBuffer } = require_buffer_util();
    var kByteLength = Symbol("kByteLength");
    var maskBuffer = Buffer.alloc(4);
    var RANDOM_POOL_SIZE = 8 * 1024;
    var randomPool;
    var randomPoolPointer = RANDOM_POOL_SIZE;
    var DEFAULT = 0;
    var DEFLATING = 1;
    var GET_BLOB_DATA = 2;
    var Sender2 = class _Sender {
      /**
       * Creates a Sender instance.
       *
       * @param {Duplex} socket The connection socket
       * @param {Object} [extensions] An object containing the negotiated extensions
       * @param {Function} [generateMask] The function used to generate the masking
       *     key
       */
      constructor(socket, extensions, generateMask) {
        this._extensions = extensions || {};
        if (generateMask) {
          this._generateMask = generateMask;
          this._maskBuffer = Buffer.alloc(4);
        }
        this._socket = socket;
        this._firstFragment = true;
        this._compress = false;
        this._bufferedBytes = 0;
        this._queue = [];
        this._state = DEFAULT;
        this.onerror = NOOP;
        this[kWebSocket] = void 0;
      }
      /**
       * Frames a piece of data according to the HyBi WebSocket protocol.
       *
       * @param {(Buffer|String)} data The data to frame
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @return {(Buffer|String)[]} The framed data
       * @public
       */
      static frame(data, options) {
        let mask;
        let merge = false;
        let offset = 2;
        let skipMasking = false;
        if (options.mask) {
          mask = options.maskBuffer || maskBuffer;
          if (options.generateMask) {
            options.generateMask(mask);
          } else {
            if (randomPoolPointer === RANDOM_POOL_SIZE) {
              if (randomPool === void 0) {
                randomPool = Buffer.alloc(RANDOM_POOL_SIZE);
              }
              randomFillSync(randomPool, 0, RANDOM_POOL_SIZE);
              randomPoolPointer = 0;
            }
            mask[0] = randomPool[randomPoolPointer++];
            mask[1] = randomPool[randomPoolPointer++];
            mask[2] = randomPool[randomPoolPointer++];
            mask[3] = randomPool[randomPoolPointer++];
          }
          skipMasking = (mask[0] | mask[1] | mask[2] | mask[3]) === 0;
          offset = 6;
        }
        let dataLength;
        if (typeof data === "string") {
          if ((!options.mask || skipMasking) && options[kByteLength] !== void 0) {
            dataLength = options[kByteLength];
          } else {
            data = Buffer.from(data);
            dataLength = data.length;
          }
        } else {
          dataLength = data.length;
          merge = options.mask && options.readOnly && !skipMasking;
        }
        let payloadLength = dataLength;
        if (dataLength >= 65536) {
          offset += 8;
          payloadLength = 127;
        } else if (dataLength > 125) {
          offset += 2;
          payloadLength = 126;
        }
        const target = Buffer.allocUnsafe(merge ? dataLength + offset : offset);
        target[0] = options.fin ? options.opcode | 128 : options.opcode;
        if (options.rsv1) target[0] |= 64;
        target[1] = payloadLength;
        if (payloadLength === 126) {
          target.writeUInt16BE(dataLength, 2);
        } else if (payloadLength === 127) {
          target[2] = target[3] = 0;
          target.writeUIntBE(dataLength, 4, 6);
        }
        if (!options.mask) {
          return dataLength ? [target, data] : [target];
        }
        target[1] |= 128;
        target[offset - 4] = mask[0];
        target[offset - 3] = mask[1];
        target[offset - 2] = mask[2];
        target[offset - 1] = mask[3];
        if (!dataLength) return [target];
        if (skipMasking) return [target, data];
        if (merge) {
          applyMask(data, mask, target, offset, dataLength);
          return [target];
        }
        applyMask(data, mask, data, 0, dataLength);
        return [target, data];
      }
      /**
       * Sends a close message to the other peer.
       *
       * @param {Number} [code] The status code component of the body
       * @param {(String|Buffer)} [data] The message component of the body
       * @param {Boolean} [mask=false] Specifies whether or not to mask the message
       * @param {Function} [cb] Callback
       * @public
       */
      close(code, data, mask, cb) {
        let buf;
        if (code === void 0) {
          buf = EMPTY_BUFFER;
        } else if (typeof code !== "number" || !isValidStatusCode(code)) {
          throw new TypeError("First argument must be a valid error code number");
        } else if (data === void 0 || !data.length) {
          buf = Buffer.allocUnsafe(2);
          buf.writeUInt16BE(code, 0);
        } else {
          const length = Buffer.byteLength(data);
          if (length > 123) {
            throw new RangeError("The message must not be greater than 123 bytes");
          }
          buf = Buffer.allocUnsafe(2 + length);
          buf.writeUInt16BE(code, 0);
          if (typeof data === "string") {
            buf.write(data, 2);
          } else if (isUint8Array(data)) {
            buf.set(data, 2);
          } else {
            throw new TypeError("Second argument must be a string or a Uint8Array");
          }
        }
        const options = {
          [kByteLength]: buf.length,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 8,
          readOnly: false,
          rsv1: false
        };
        if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, buf, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(buf, options), cb);
        }
      }
      /**
       * Sends a ping message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Boolean} [mask=false] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback
       * @public
       */
      ping(data, mask, cb) {
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (byteLength > 125) {
          throw new RangeError("The data size must not be greater than 125 bytes");
        }
        const options = {
          [kByteLength]: byteLength,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 9,
          readOnly,
          rsv1: false
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, false, options, cb]);
          } else {
            this.getBlobData(data, false, options, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(data, options), cb);
        }
      }
      /**
       * Sends a pong message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Boolean} [mask=false] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback
       * @public
       */
      pong(data, mask, cb) {
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (byteLength > 125) {
          throw new RangeError("The data size must not be greater than 125 bytes");
        }
        const options = {
          [kByteLength]: byteLength,
          fin: true,
          generateMask: this._generateMask,
          mask,
          maskBuffer: this._maskBuffer,
          opcode: 10,
          readOnly,
          rsv1: false
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, false, options, cb]);
          } else {
            this.getBlobData(data, false, options, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, false, options, cb]);
        } else {
          this.sendFrame(_Sender.frame(data, options), cb);
        }
      }
      /**
       * Sends a data message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Object} options Options object
       * @param {Boolean} [options.binary=false] Specifies whether `data` is binary
       *     or text
       * @param {Boolean} [options.compress=false] Specifies whether or not to
       *     compress `data`
       * @param {Boolean} [options.fin=false] Specifies whether the fragment is the
       *     last one
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Function} [cb] Callback
       * @public
       */
      send(data, options, cb) {
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        let opcode = options.binary ? 2 : 1;
        let rsv1 = options.compress;
        let byteLength;
        let readOnly;
        if (typeof data === "string") {
          byteLength = Buffer.byteLength(data);
          readOnly = false;
        } else if (isBlob(data)) {
          byteLength = data.size;
          readOnly = false;
        } else {
          data = toBuffer(data);
          byteLength = data.length;
          readOnly = toBuffer.readOnly;
        }
        if (this._firstFragment) {
          this._firstFragment = false;
          if (rsv1 && perMessageDeflate && perMessageDeflate.params[perMessageDeflate._isServer ? "server_no_context_takeover" : "client_no_context_takeover"]) {
            rsv1 = byteLength >= perMessageDeflate._threshold;
          }
          this._compress = rsv1;
        } else {
          rsv1 = false;
          opcode = 0;
        }
        if (options.fin) this._firstFragment = true;
        const opts = {
          [kByteLength]: byteLength,
          fin: options.fin,
          generateMask: this._generateMask,
          mask: options.mask,
          maskBuffer: this._maskBuffer,
          opcode,
          readOnly,
          rsv1
        };
        if (isBlob(data)) {
          if (this._state !== DEFAULT) {
            this.enqueue([this.getBlobData, data, this._compress, opts, cb]);
          } else {
            this.getBlobData(data, this._compress, opts, cb);
          }
        } else if (this._state !== DEFAULT) {
          this.enqueue([this.dispatch, data, this._compress, opts, cb]);
        } else {
          this.dispatch(data, this._compress, opts, cb);
        }
      }
      /**
       * Gets the contents of a blob as binary data.
       *
       * @param {Blob} blob The blob
       * @param {Boolean} [compress=false] Specifies whether or not to compress
       *     the data
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @param {Function} [cb] Callback
       * @private
       */
      getBlobData(blob, compress, options, cb) {
        this._bufferedBytes += options[kByteLength];
        this._state = GET_BLOB_DATA;
        blob.arrayBuffer().then((arrayBuffer) => {
          if (this._socket.destroyed) {
            const err = new Error(
              "The socket was closed while the blob was being read"
            );
            process.nextTick(callCallbacks, this, err, cb);
            return;
          }
          this._bufferedBytes -= options[kByteLength];
          const data = toBuffer(arrayBuffer);
          if (!compress) {
            this._state = DEFAULT;
            this.sendFrame(_Sender.frame(data, options), cb);
            this.dequeue();
          } else {
            this.dispatch(data, compress, options, cb);
          }
        }).catch((err) => {
          process.nextTick(onError, this, err, cb);
        });
      }
      /**
       * Dispatches a message.
       *
       * @param {(Buffer|String)} data The message to send
       * @param {Boolean} [compress=false] Specifies whether or not to compress
       *     `data`
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @param {Function} [cb] Callback
       * @private
       */
      dispatch(data, compress, options, cb) {
        if (!compress) {
          this.sendFrame(_Sender.frame(data, options), cb);
          return;
        }
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        this._bufferedBytes += options[kByteLength];
        this._state = DEFLATING;
        perMessageDeflate.compress(data, options.fin, (_, buf) => {
          if (this._socket.destroyed) {
            const err = new Error(
              "The socket was closed while data was being compressed"
            );
            callCallbacks(this, err, cb);
            return;
          }
          this._bufferedBytes -= options[kByteLength];
          this._state = DEFAULT;
          options.readOnly = false;
          this.sendFrame(_Sender.frame(buf, options), cb);
          this.dequeue();
        });
      }
      /**
       * Executes queued send operations.
       *
       * @private
       */
      dequeue() {
        while (this._state === DEFAULT && this._queue.length) {
          const params = this._queue.shift();
          this._bufferedBytes -= params[3][kByteLength];
          Reflect.apply(params[0], this, params.slice(1));
        }
      }
      /**
       * Enqueues a send operation.
       *
       * @param {Array} params Send operation parameters.
       * @private
       */
      enqueue(params) {
        this._bufferedBytes += params[3][kByteLength];
        this._queue.push(params);
      }
      /**
       * Sends a frame.
       *
       * @param {(Buffer | String)[]} list The frame to send
       * @param {Function} [cb] Callback
       * @private
       */
      sendFrame(list, cb) {
        if (list.length === 2) {
          this._socket.cork();
          this._socket.write(list[0]);
          this._socket.write(list[1], cb);
          this._socket.uncork();
        } else {
          this._socket.write(list[0], cb);
        }
      }
    };
    module.exports = Sender2;
    function callCallbacks(sender, err, cb) {
      if (typeof cb === "function") cb(err);
      for (let i = 0; i < sender._queue.length; i++) {
        const params = sender._queue[i];
        const callback = params[params.length - 1];
        if (typeof callback === "function") callback(err);
      }
    }
    function onError(sender, err, cb) {
      callCallbacks(sender, err, cb);
      sender.onerror(err);
    }
  }
});

// ../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/event-target.js
var require_event_target = __commonJS({
  "../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/event-target.js"(exports, module) {
    "use strict";
    var { kForOnEventAttribute, kListener } = require_constants();
    var kCode = Symbol("kCode");
    var kData = Symbol("kData");
    var kError = Symbol("kError");
    var kMessage = Symbol("kMessage");
    var kReason = Symbol("kReason");
    var kTarget = Symbol("kTarget");
    var kType = Symbol("kType");
    var kWasClean = Symbol("kWasClean");
    var Event = class {
      /**
       * Create a new `Event`.
       *
       * @param {String} type The name of the event
       * @throws {TypeError} If the `type` argument is not specified
       */
      constructor(type) {
        this[kTarget] = null;
        this[kType] = type;
      }
      /**
       * @type {*}
       */
      get target() {
        return this[kTarget];
      }
      /**
       * @type {String}
       */
      get type() {
        return this[kType];
      }
    };
    Object.defineProperty(Event.prototype, "target", { enumerable: true });
    Object.defineProperty(Event.prototype, "type", { enumerable: true });
    var CloseEvent = class extends Event {
      /**
       * Create a new `CloseEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {Number} [options.code=0] The status code explaining why the
       *     connection was closed
       * @param {String} [options.reason=''] A human-readable string explaining why
       *     the connection was closed
       * @param {Boolean} [options.wasClean=false] Indicates whether or not the
       *     connection was cleanly closed
       */
      constructor(type, options = {}) {
        super(type);
        this[kCode] = options.code === void 0 ? 0 : options.code;
        this[kReason] = options.reason === void 0 ? "" : options.reason;
        this[kWasClean] = options.wasClean === void 0 ? false : options.wasClean;
      }
      /**
       * @type {Number}
       */
      get code() {
        return this[kCode];
      }
      /**
       * @type {String}
       */
      get reason() {
        return this[kReason];
      }
      /**
       * @type {Boolean}
       */
      get wasClean() {
        return this[kWasClean];
      }
    };
    Object.defineProperty(CloseEvent.prototype, "code", { enumerable: true });
    Object.defineProperty(CloseEvent.prototype, "reason", { enumerable: true });
    Object.defineProperty(CloseEvent.prototype, "wasClean", { enumerable: true });
    var ErrorEvent = class extends Event {
      /**
       * Create a new `ErrorEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {*} [options.error=null] The error that generated this event
       * @param {String} [options.message=''] The error message
       */
      constructor(type, options = {}) {
        super(type);
        this[kError] = options.error === void 0 ? null : options.error;
        this[kMessage] = options.message === void 0 ? "" : options.message;
      }
      /**
       * @type {*}
       */
      get error() {
        return this[kError];
      }
      /**
       * @type {String}
       */
      get message() {
        return this[kMessage];
      }
    };
    Object.defineProperty(ErrorEvent.prototype, "error", { enumerable: true });
    Object.defineProperty(ErrorEvent.prototype, "message", { enumerable: true });
    var MessageEvent = class extends Event {
      /**
       * Create a new `MessageEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {*} [options.data=null] The message content
       */
      constructor(type, options = {}) {
        super(type);
        this[kData] = options.data === void 0 ? null : options.data;
      }
      /**
       * @type {*}
       */
      get data() {
        return this[kData];
      }
    };
    Object.defineProperty(MessageEvent.prototype, "data", { enumerable: true });
    var EventTarget = {
      /**
       * Register an event listener.
       *
       * @param {String} type A string representing the event type to listen for
       * @param {(Function|Object)} handler The listener to add
       * @param {Object} [options] An options object specifies characteristics about
       *     the event listener
       * @param {Boolean} [options.once=false] A `Boolean` indicating that the
       *     listener should be invoked at most once after being added. If `true`,
       *     the listener would be automatically removed when invoked.
       * @public
       */
      addEventListener(type, handler, options = {}) {
        for (const listener of this.listeners(type)) {
          if (!options[kForOnEventAttribute] && listener[kListener] === handler && !listener[kForOnEventAttribute]) {
            return;
          }
        }
        let wrapper;
        if (type === "message") {
          wrapper = function onMessage(data, isBinary) {
            const event = new MessageEvent("message", {
              data: isBinary ? data : data.toString()
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "close") {
          wrapper = function onClose(code, message) {
            const event = new CloseEvent("close", {
              code,
              reason: message.toString(),
              wasClean: this._closeFrameReceived && this._closeFrameSent
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "error") {
          wrapper = function onError(error) {
            const event = new ErrorEvent("error", {
              error,
              message: error.message
            });
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else if (type === "open") {
          wrapper = function onOpen() {
            const event = new Event("open");
            event[kTarget] = this;
            callListener(handler, this, event);
          };
        } else {
          return;
        }
        wrapper[kForOnEventAttribute] = !!options[kForOnEventAttribute];
        wrapper[kListener] = handler;
        if (options.once) {
          this.once(type, wrapper);
        } else {
          this.on(type, wrapper);
        }
      },
      /**
       * Remove an event listener.
       *
       * @param {String} type A string representing the event type to remove
       * @param {(Function|Object)} handler The listener to remove
       * @public
       */
      removeEventListener(type, handler) {
        for (const listener of this.listeners(type)) {
          if (listener[kListener] === handler && !listener[kForOnEventAttribute]) {
            this.removeListener(type, listener);
            break;
          }
        }
      }
    };
    module.exports = {
      CloseEvent,
      ErrorEvent,
      Event,
      EventTarget,
      MessageEvent
    };
    function callListener(listener, thisArg, event) {
      if (typeof listener === "object" && listener.handleEvent) {
        listener.handleEvent.call(listener, event);
      } else {
        listener.call(thisArg, event);
      }
    }
  }
});

// ../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/extension.js
var require_extension = __commonJS({
  "../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/extension.js"(exports, module) {
    "use strict";
    var { tokenChars } = require_validation();
    function push(dest, name, elem) {
      if (dest[name] === void 0) dest[name] = [elem];
      else dest[name].push(elem);
    }
    function parse(header) {
      const offers = /* @__PURE__ */ Object.create(null);
      let params = /* @__PURE__ */ Object.create(null);
      let mustUnescape = false;
      let isEscaping = false;
      let inQuotes = false;
      let extensionName;
      let paramName;
      let start = -1;
      let code = -1;
      let end = -1;
      let i = 0;
      for (; i < header.length; i++) {
        code = header.charCodeAt(i);
        if (extensionName === void 0) {
          if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (i !== 0 && (code === 32 || code === 9)) {
            if (end === -1 && start !== -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            const name = header.slice(start, end);
            if (code === 44) {
              push(offers, name, params);
              params = /* @__PURE__ */ Object.create(null);
            } else {
              extensionName = name;
            }
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        } else if (paramName === void 0) {
          if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (code === 32 || code === 9) {
            if (end === -1 && start !== -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            push(params, header.slice(start, end), true);
            if (code === 44) {
              push(offers, extensionName, params);
              params = /* @__PURE__ */ Object.create(null);
              extensionName = void 0;
            }
            start = end = -1;
          } else if (code === 61 && start !== -1 && end === -1) {
            paramName = header.slice(start, i);
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        } else {
          if (isEscaping) {
            if (tokenChars[code] !== 1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (start === -1) start = i;
            else if (!mustUnescape) mustUnescape = true;
            isEscaping = false;
          } else if (inQuotes) {
            if (tokenChars[code] === 1) {
              if (start === -1) start = i;
            } else if (code === 34 && start !== -1) {
              inQuotes = false;
              end = i;
            } else if (code === 92) {
              isEscaping = true;
            } else {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
          } else if (code === 34 && header.charCodeAt(i - 1) === 61) {
            inQuotes = true;
          } else if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (start !== -1 && (code === 32 || code === 9)) {
            if (end === -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            let value = header.slice(start, end);
            if (mustUnescape) {
              value = value.replace(/\\/g, "");
              mustUnescape = false;
            }
            push(params, paramName, value);
            if (code === 44) {
              push(offers, extensionName, params);
              params = /* @__PURE__ */ Object.create(null);
              extensionName = void 0;
            }
            paramName = void 0;
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        }
      }
      if (start === -1 || inQuotes || code === 32 || code === 9) {
        throw new SyntaxError("Unexpected end of input");
      }
      if (end === -1) end = i;
      const token = header.slice(start, end);
      if (extensionName === void 0) {
        push(offers, token, params);
      } else {
        if (paramName === void 0) {
          push(params, token, true);
        } else if (mustUnescape) {
          push(params, paramName, token.replace(/\\/g, ""));
        } else {
          push(params, paramName, token);
        }
        push(offers, extensionName, params);
      }
      return offers;
    }
    function format(extensions) {
      return Object.keys(extensions).map((extension2) => {
        let configurations = extensions[extension2];
        if (!Array.isArray(configurations)) configurations = [configurations];
        return configurations.map((params) => {
          return [extension2].concat(
            Object.keys(params).map((k) => {
              let values = params[k];
              if (!Array.isArray(values)) values = [values];
              return values.map((v) => v === true ? k : `${k}=${v}`).join("; ");
            })
          ).join("; ");
        }).join(", ");
      }).join(", ");
    }
    module.exports = { format, parse };
  }
});

// ../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/websocket.js
var require_websocket = __commonJS({
  "../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/websocket.js"(exports, module) {
    "use strict";
    var EventEmitter = __require("events");
    var https = __require("https");
    var http2 = __require("http");
    var net = __require("net");
    var querystring = __require("querystring");
    var tls = __require("tls");
    var { randomBytes: randomBytes2, createHash } = __require("crypto");
    var { Duplex, Readable } = __require("stream");
    var { URL: URL2 } = __require("url");
    var PerMessageDeflate2 = require_permessage_deflate();
    var Receiver2 = require_receiver();
    var Sender2 = require_sender();
    var { isBlob } = require_validation();
    var {
      BINARY_TYPES,
      CLOSE_TIMEOUT,
      EMPTY_BUFFER,
      GUID,
      kForOnEventAttribute,
      kListener,
      kStatusCode,
      kWebSocket,
      NOOP
    } = require_constants();
    var {
      EventTarget: { addEventListener, removeEventListener }
    } = require_event_target();
    var { format, parse } = require_extension();
    var { toBuffer } = require_buffer_util();
    var kAborted = Symbol("kAborted");
    var protocolVersions = [8, 13];
    var readyStates = ["CONNECTING", "OPEN", "CLOSING", "CLOSED"];
    var subprotocolRegex = /^[!#$%&'*+\-.0-9A-Z^_`|a-z~]+$/;
    var WebSocket2 = class _WebSocket extends EventEmitter {
      /**
       * Create a new `WebSocket`.
       *
       * @param {(String|URL)} address The URL to which to connect
       * @param {(String|String[])} [protocols] The subprotocols
       * @param {Object} [options] Connection options
       */
      constructor(address, protocols, options) {
        super();
        this._binaryType = BINARY_TYPES[0];
        this._closeCode = 1006;
        this._closeFrameReceived = false;
        this._closeFrameSent = false;
        this._closeMessage = EMPTY_BUFFER;
        this._closeTimer = null;
        this._errorEmitted = false;
        this._extensions = {};
        this._paused = false;
        this._protocol = "";
        this._readyState = _WebSocket.CONNECTING;
        this._receiver = null;
        this._sender = null;
        this._socket = null;
        if (address !== null) {
          this._bufferedAmount = 0;
          this._isServer = false;
          this._redirects = 0;
          if (protocols === void 0) {
            if (!options || options.protocols === void 0) {
              protocols = [];
            } else if (Array.isArray(options.protocols)) {
              protocols = options.protocols;
            } else {
              protocols = [options.protocols];
            }
          } else if (!Array.isArray(protocols)) {
            if (typeof protocols === "object" && protocols !== null) {
              options = protocols;
              if (options.protocols === void 0) {
                protocols = [];
              } else if (Array.isArray(options.protocols)) {
                protocols = options.protocols;
              } else {
                protocols = [options.protocols];
              }
            } else {
              protocols = [protocols];
            }
          }
          options = initAsClient(this, address, protocols, options);
        } else {
          this._isServer = true;
        }
        if (options.autoPong) {
          this._autoPong = true;
          this._autoPongComplete = () => autoPongComplete(this);
          this._pendingAutoPongs = 0;
          this._maxPendingAutoPongs = options.maxPendingAutoPongs | 0;
        }
        this._closeTimeout = options.closeTimeout;
      }
      /**
       * For historical reasons, the custom "nodebuffer" type is used by the default
       * instead of "blob".
       *
       * @type {String}
       */
      get binaryType() {
        return this._binaryType;
      }
      set binaryType(type) {
        if (!BINARY_TYPES.includes(type)) return;
        this._binaryType = type;
        if (this._receiver) this._receiver._binaryType = type;
      }
      /**
       * @type {Number}
       */
      get bufferedAmount() {
        if (!this._socket) return this._bufferedAmount;
        return this._socket._writableState.length + this._sender._bufferedBytes;
      }
      /**
       * @type {String}
       */
      get extensions() {
        return Object.keys(this._extensions).join();
      }
      /**
       * @type {Boolean}
       */
      get isPaused() {
        return this._paused;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onclose() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onerror() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onopen() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onmessage() {
        return null;
      }
      /**
       * @type {String}
       */
      get protocol() {
        return this._protocol;
      }
      /**
       * @type {Number}
       */
      get readyState() {
        return this._readyState;
      }
      /**
       * @type {String}
       */
      get url() {
        return this._url;
      }
      /**
       * Set up the socket and the internal resources.
       *
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Object} options Options object
       * @param {Boolean} [options.allowSynchronousEvents=false] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Number} [options.maxBufferedChunks=0] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=0] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=0] The maximum allowed message size
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       * @private
       */
      setSocket(socket, head, options) {
        const receiver = new Receiver2({
          allowSynchronousEvents: options.allowSynchronousEvents,
          binaryType: this.binaryType,
          extensions: this._extensions,
          isServer: this._isServer,
          maxBufferedChunks: options.maxBufferedChunks,
          maxFragments: options.maxFragments,
          maxPayload: options.maxPayload,
          skipUTF8Validation: options.skipUTF8Validation
        });
        const sender = new Sender2(socket, this._extensions, options.generateMask);
        this._receiver = receiver;
        this._sender = sender;
        this._socket = socket;
        receiver[kWebSocket] = this;
        sender[kWebSocket] = this;
        socket[kWebSocket] = this;
        receiver.on("conclude", receiverOnConclude);
        receiver.on("drain", receiverOnDrain);
        receiver.on("error", receiverOnError);
        receiver.on("message", receiverOnMessage);
        receiver.on("ping", receiverOnPing);
        receiver.on("pong", receiverOnPong);
        sender.onerror = senderOnError;
        if (socket.setTimeout) socket.setTimeout(0);
        if (socket.setNoDelay) socket.setNoDelay();
        if (head.length > 0) socket.unshift(head);
        socket.on("close", socketOnClose);
        socket.on("data", socketOnData);
        socket.on("end", socketOnEnd);
        socket.on("error", socketOnError);
        this._readyState = _WebSocket.OPEN;
        this.emit("open");
      }
      /**
       * Emit the `'close'` event.
       *
       * @private
       */
      emitClose() {
        if (!this._socket) {
          this._readyState = _WebSocket.CLOSED;
          this.emit("close", this._closeCode, this._closeMessage);
          return;
        }
        if (this._extensions[PerMessageDeflate2.extensionName]) {
          this._extensions[PerMessageDeflate2.extensionName].cleanup();
        }
        this._receiver.removeAllListeners();
        this._readyState = _WebSocket.CLOSED;
        this.emit("close", this._closeCode, this._closeMessage);
      }
      /**
       * Start a closing handshake.
       *
       *          +----------+   +-----------+   +----------+
       *     - - -|ws.close()|-->|close frame|-->|ws.close()|- - -
       *    |     +----------+   +-----------+   +----------+     |
       *          +----------+   +-----------+         |
       * CLOSING  |ws.close()|<--|close frame|<--+-----+       CLOSING
       *          +----------+   +-----------+   |
       *    |           |                        |   +---+        |
       *                +------------------------+-->|fin| - - - -
       *    |         +---+                      |   +---+
       *     - - - - -|fin|<---------------------+
       *              +---+
       *
       * @param {Number} [code] Status code explaining why the connection is closing
       * @param {(String|Buffer)} [data] The reason why the connection is
       *     closing
       * @public
       */
      close(code, data) {
        if (this.readyState === _WebSocket.CLOSED) return;
        if (this.readyState === _WebSocket.CONNECTING) {
          const msg = "WebSocket was closed before the connection was established";
          abortHandshake(this, this._req, msg);
          return;
        }
        if (this.readyState === _WebSocket.CLOSING) {
          if (this._closeFrameSent && (this._closeFrameReceived || this._receiver._writableState.errorEmitted)) {
            this._socket.end();
          }
          return;
        }
        this._sender.close(code, data, !this._isServer, (err) => {
          if (err) return;
          this._closeFrameSent = true;
          if (this._closeFrameReceived || this._receiver._writableState.errorEmitted) {
            this._socket.end();
          }
        });
        this._readyState = _WebSocket.CLOSING;
        setCloseTimer(this);
      }
      /**
       * Pause the socket.
       *
       * @public
       */
      pause() {
        if (this.readyState === _WebSocket.CONNECTING || this.readyState === _WebSocket.CLOSED) {
          return;
        }
        this._paused = true;
        this._socket.pause();
      }
      /**
       * Send a ping.
       *
       * @param {*} [data] The data to send
       * @param {Boolean} [mask] Indicates whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when the ping is sent
       * @public
       */
      ping(data, mask, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof data === "function") {
          cb = data;
          data = mask = void 0;
        } else if (typeof mask === "function") {
          cb = mask;
          mask = void 0;
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        if (mask === void 0) mask = !this._isServer;
        this._sender.ping(data || EMPTY_BUFFER, mask, cb);
      }
      /**
       * Send a pong.
       *
       * @param {*} [data] The data to send
       * @param {Boolean} [mask] Indicates whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when the pong is sent
       * @public
       */
      pong(data, mask, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof data === "function") {
          cb = data;
          data = mask = void 0;
        } else if (typeof mask === "function") {
          cb = mask;
          mask = void 0;
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        if (mask === void 0) mask = !this._isServer;
        this._sender.pong(data || EMPTY_BUFFER, mask, cb);
      }
      /**
       * Resume the socket.
       *
       * @public
       */
      resume() {
        if (this.readyState === _WebSocket.CONNECTING || this.readyState === _WebSocket.CLOSED) {
          return;
        }
        this._paused = false;
        if (!this._receiver._writableState.needDrain) this._socket.resume();
      }
      /**
       * Send a data message.
       *
       * @param {*} data The message to send
       * @param {Object} [options] Options object
       * @param {Boolean} [options.binary] Specifies whether `data` is binary or
       *     text
       * @param {Boolean} [options.compress] Specifies whether or not to compress
       *     `data`
       * @param {Boolean} [options.fin=true] Specifies whether the fragment is the
       *     last one
       * @param {Boolean} [options.mask] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when data is written out
       * @public
       */
      send(data, options, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof options === "function") {
          cb = options;
          options = {};
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        const opts = {
          binary: typeof data !== "string",
          mask: !this._isServer,
          compress: true,
          fin: true,
          ...options
        };
        if (!this._extensions[PerMessageDeflate2.extensionName]) {
          opts.compress = false;
        }
        this._sender.send(data || EMPTY_BUFFER, opts, cb);
      }
      /**
       * Forcibly close the connection.
       *
       * @public
       */
      terminate() {
        if (this.readyState === _WebSocket.CLOSED) return;
        if (this.readyState === _WebSocket.CONNECTING) {
          const msg = "WebSocket was closed before the connection was established";
          abortHandshake(this, this._req, msg);
          return;
        }
        if (this._socket) {
          this._readyState = _WebSocket.CLOSING;
          this._socket.destroy();
        }
      }
    };
    Object.defineProperty(WebSocket2, "CONNECTING", {
      enumerable: true,
      value: readyStates.indexOf("CONNECTING")
    });
    Object.defineProperty(WebSocket2.prototype, "CONNECTING", {
      enumerable: true,
      value: readyStates.indexOf("CONNECTING")
    });
    Object.defineProperty(WebSocket2, "OPEN", {
      enumerable: true,
      value: readyStates.indexOf("OPEN")
    });
    Object.defineProperty(WebSocket2.prototype, "OPEN", {
      enumerable: true,
      value: readyStates.indexOf("OPEN")
    });
    Object.defineProperty(WebSocket2, "CLOSING", {
      enumerable: true,
      value: readyStates.indexOf("CLOSING")
    });
    Object.defineProperty(WebSocket2.prototype, "CLOSING", {
      enumerable: true,
      value: readyStates.indexOf("CLOSING")
    });
    Object.defineProperty(WebSocket2, "CLOSED", {
      enumerable: true,
      value: readyStates.indexOf("CLOSED")
    });
    Object.defineProperty(WebSocket2.prototype, "CLOSED", {
      enumerable: true,
      value: readyStates.indexOf("CLOSED")
    });
    [
      "binaryType",
      "bufferedAmount",
      "extensions",
      "isPaused",
      "protocol",
      "readyState",
      "url"
    ].forEach((property) => {
      Object.defineProperty(WebSocket2.prototype, property, { enumerable: true });
    });
    ["open", "error", "close", "message"].forEach((method) => {
      Object.defineProperty(WebSocket2.prototype, `on${method}`, {
        enumerable: true,
        get() {
          for (const listener of this.listeners(method)) {
            if (listener[kForOnEventAttribute]) return listener[kListener];
          }
          return null;
        },
        set(handler) {
          for (const listener of this.listeners(method)) {
            if (listener[kForOnEventAttribute]) {
              this.removeListener(method, listener);
              break;
            }
          }
          if (typeof handler !== "function") return;
          this.addEventListener(method, handler, {
            [kForOnEventAttribute]: true
          });
        }
      });
    });
    WebSocket2.prototype.addEventListener = addEventListener;
    WebSocket2.prototype.removeEventListener = removeEventListener;
    module.exports = WebSocket2;
    function initAsClient(websocket, address, protocols, options) {
      const opts = {
        allowSynchronousEvents: true,
        autoPong: true,
        closeTimeout: CLOSE_TIMEOUT,
        protocolVersion: protocolVersions[1],
        maxBufferedChunks: 256 * 1024,
        maxFragments: 16 * 1024,
        maxPayload: 100 * 1024 * 1024,
        maxPendingAutoPongs: 60,
        skipUTF8Validation: false,
        perMessageDeflate: true,
        followRedirects: false,
        maxRedirects: 10,
        ...options,
        socketPath: void 0,
        hostname: void 0,
        protocol: void 0,
        protocols: void 0,
        timeout: void 0,
        method: "GET",
        host: void 0,
        path: void 0,
        port: void 0
      };
      if (!protocolVersions.includes(opts.protocolVersion)) {
        throw new RangeError(
          `Unsupported protocol version: ${opts.protocolVersion} (supported versions: ${protocolVersions.join(", ")})`
        );
      }
      let parsedUrl;
      if (address instanceof URL2) {
        parsedUrl = address;
      } else {
        try {
          parsedUrl = new URL2(address);
        } catch {
          throw new SyntaxError(`Invalid URL: ${address}`);
        }
      }
      if (parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:") {
        parsedUrl = new URL2(parsedUrl);
        parsedUrl.protocol = parsedUrl.protocol === "http:" ? "ws:" : "wss:";
      }
      websocket._url = parsedUrl.href;
      const isSecure = parsedUrl.protocol === "wss:";
      const isIpcUrl = parsedUrl.protocol === "ws+unix:";
      let invalidUrlMessage;
      if (parsedUrl.protocol !== "ws:" && !isSecure && !isIpcUrl) {
        invalidUrlMessage = `The URL's protocol must be one of "ws:", "wss:", "http:", "https:", or "ws+unix:"`;
      } else if (isIpcUrl && !parsedUrl.pathname) {
        invalidUrlMessage = "The URL's pathname is empty";
      } else if (parsedUrl.hash) {
        invalidUrlMessage = "The URL contains a fragment identifier";
      }
      if (invalidUrlMessage) {
        const err = new SyntaxError(invalidUrlMessage);
        if (websocket._redirects === 0) {
          throw err;
        } else {
          emitErrorAndClose(websocket, err);
          return;
        }
      }
      const defaultPort = isSecure ? 443 : 80;
      const key = randomBytes2(16).toString("base64");
      const request = isSecure ? https.request : http2.request;
      const protocolSet = /* @__PURE__ */ new Set();
      let perMessageDeflate;
      opts.createConnection = opts.createConnection || (isSecure ? tlsConnect : netConnect);
      opts.defaultPort = opts.defaultPort || defaultPort;
      opts.port = parsedUrl.port || defaultPort;
      opts.host = parsedUrl.hostname.startsWith("[") ? parsedUrl.hostname.slice(1, -1) : parsedUrl.hostname;
      opts.headers = {
        ...opts.headers,
        "Sec-WebSocket-Version": opts.protocolVersion,
        "Sec-WebSocket-Key": key,
        Connection: "Upgrade",
        Upgrade: "websocket"
      };
      opts.path = parsedUrl.pathname + parsedUrl.search;
      opts.timeout = opts.handshakeTimeout;
      if (opts.perMessageDeflate) {
        perMessageDeflate = new PerMessageDeflate2({
          ...opts.perMessageDeflate,
          isServer: false,
          maxPayload: opts.maxPayload
        });
        opts.headers["Sec-WebSocket-Extensions"] = format({
          [PerMessageDeflate2.extensionName]: perMessageDeflate.offer()
        });
      }
      if (protocols.length) {
        for (const protocol of protocols) {
          if (typeof protocol !== "string" || !subprotocolRegex.test(protocol) || protocolSet.has(protocol)) {
            throw new SyntaxError(
              "An invalid or duplicated subprotocol was specified"
            );
          }
          protocolSet.add(protocol);
        }
        opts.headers["Sec-WebSocket-Protocol"] = protocols.join(",");
      }
      if (opts.origin) {
        if (opts.protocolVersion < 13) {
          opts.headers["Sec-WebSocket-Origin"] = opts.origin;
        } else {
          opts.headers.Origin = opts.origin;
        }
      }
      if (parsedUrl.username || parsedUrl.password) {
        const username = querystring.unescape(parsedUrl.username);
        const password = querystring.unescape(parsedUrl.password);
        opts.auth = `${username}:${password}`;
      }
      if (isIpcUrl) {
        const i = opts.path.indexOf(":");
        if (i === -1) {
          opts.socketPath = opts.path;
          opts.path = "";
        } else {
          opts.socketPath = opts.path.slice(0, i);
          opts.path = opts.path.slice(i + 1);
        }
      }
      let req;
      if (opts.followRedirects) {
        if (websocket._redirects === 0) {
          websocket._originalIpc = isIpcUrl;
          websocket._originalSecure = isSecure;
          websocket._originalHostOrSocketPath = isIpcUrl ? opts.socketPath : parsedUrl.host;
          const headers = options && options.headers;
          options = { ...options, headers: {} };
          if (headers) {
            for (const [key2, value] of Object.entries(headers)) {
              options.headers[key2.toLowerCase()] = value;
            }
          }
        } else if (websocket.listenerCount("redirect") === 0) {
          const isSameHost = isIpcUrl ? websocket._originalIpc ? opts.socketPath === websocket._originalHostOrSocketPath : false : websocket._originalIpc ? false : parsedUrl.host === websocket._originalHostOrSocketPath;
          if (!isSameHost || websocket._originalSecure && !isSecure) {
            delete opts.headers.authorization;
            delete opts.headers.cookie;
            if (!isSameHost) delete opts.headers.host;
            opts.auth = void 0;
          }
        }
        if (opts.auth && !options.headers.authorization) {
          options.headers.authorization = "Basic " + Buffer.from(opts.auth).toString("base64");
        }
        try {
          req = websocket._req = request(opts);
        } catch (err) {
          if (websocket._redirects === 0) throw err;
          emitErrorAndClose(websocket, err);
          return;
        }
        if (websocket._redirects) {
          websocket.emit("redirect", websocket.url, req);
        }
      } else {
        req = websocket._req = request(opts);
      }
      if (opts.timeout) {
        req.on("timeout", () => {
          abortHandshake(websocket, req, "Opening handshake has timed out");
        });
      }
      req.on("error", (err) => {
        if (req === null || req[kAborted]) return;
        req = websocket._req = null;
        emitErrorAndClose(websocket, err);
      });
      req.on("response", (res) => {
        const location = res.headers.location;
        const statusCode = res.statusCode;
        if (location && opts.followRedirects && statusCode >= 300 && statusCode < 400) {
          if (++websocket._redirects > opts.maxRedirects) {
            abortHandshake(websocket, req, "Maximum redirects exceeded");
            return;
          }
          req.abort();
          let addr;
          try {
            addr = new URL2(location, address);
          } catch (e) {
            const err = new SyntaxError(`Invalid URL: ${location}`);
            emitErrorAndClose(websocket, err);
            return;
          }
          initAsClient(websocket, addr, protocols, options);
        } else if (!websocket.emit("unexpected-response", req, res)) {
          abortHandshake(
            websocket,
            req,
            `Unexpected server response: ${res.statusCode}`
          );
        }
      });
      req.on("upgrade", (res, socket, head) => {
        websocket.emit("upgrade", res);
        if (websocket.readyState !== WebSocket2.CONNECTING) return;
        req = websocket._req = null;
        const upgrade = res.headers.upgrade;
        if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
          abortHandshake(websocket, socket, "Invalid Upgrade header");
          return;
        }
        const digest = createHash("sha1").update(key + GUID).digest("base64");
        if (res.headers["sec-websocket-accept"] !== digest) {
          abortHandshake(websocket, socket, "Invalid Sec-WebSocket-Accept header");
          return;
        }
        const serverProt = res.headers["sec-websocket-protocol"];
        let protError;
        if (serverProt !== void 0) {
          if (!protocolSet.size) {
            protError = "Server sent a subprotocol but none was requested";
          } else if (!protocolSet.has(serverProt)) {
            protError = "Server sent an invalid subprotocol";
          }
        } else if (protocolSet.size) {
          protError = "Server sent no subprotocol";
        }
        if (protError) {
          abortHandshake(websocket, socket, protError);
          return;
        }
        if (serverProt) websocket._protocol = serverProt;
        const secWebSocketExtensions = res.headers["sec-websocket-extensions"];
        if (secWebSocketExtensions !== void 0) {
          if (!perMessageDeflate) {
            const message = "Server sent a Sec-WebSocket-Extensions header but no extension was requested";
            abortHandshake(websocket, socket, message);
            return;
          }
          let extensions;
          try {
            extensions = parse(secWebSocketExtensions);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Extensions header";
            abortHandshake(websocket, socket, message);
            return;
          }
          const extensionNames = Object.keys(extensions);
          if (extensionNames.length !== 1 || extensionNames[0] !== PerMessageDeflate2.extensionName) {
            const message = "Server indicated an extension that was not requested";
            abortHandshake(websocket, socket, message);
            return;
          }
          try {
            perMessageDeflate.accept(extensions[PerMessageDeflate2.extensionName]);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Extensions header";
            abortHandshake(websocket, socket, message);
            return;
          }
          websocket._extensions[PerMessageDeflate2.extensionName] = perMessageDeflate;
        }
        websocket.setSocket(socket, head, {
          allowSynchronousEvents: opts.allowSynchronousEvents,
          generateMask: opts.generateMask,
          maxBufferedChunks: opts.maxBufferedChunks,
          maxFragments: opts.maxFragments,
          maxPayload: opts.maxPayload,
          skipUTF8Validation: opts.skipUTF8Validation
        });
      });
      if (opts.finishRequest) {
        opts.finishRequest(req, websocket);
      } else {
        req.end();
      }
      return opts;
    }
    function emitErrorAndClose(websocket, err) {
      websocket._readyState = WebSocket2.CLOSING;
      websocket._errorEmitted = true;
      websocket.emit("error", err);
      websocket.emitClose();
    }
    function netConnect(options) {
      options.path = options.socketPath;
      return net.connect(options);
    }
    function tlsConnect(options) {
      options.path = void 0;
      if (!options.servername && options.servername !== "") {
        options.servername = net.isIP(options.host) ? "" : options.host;
      }
      return tls.connect(options);
    }
    function abortHandshake(websocket, stream, message) {
      websocket._readyState = WebSocket2.CLOSING;
      const err = new Error(message);
      Error.captureStackTrace(err, abortHandshake);
      if (stream.setHeader) {
        stream[kAborted] = true;
        stream.abort();
        if (stream.socket && !stream.socket.destroyed) {
          stream.socket.destroy();
        }
        process.nextTick(emitErrorAndClose, websocket, err);
      } else {
        stream.destroy(err);
        stream.once("error", websocket.emit.bind(websocket, "error"));
        stream.once("close", websocket.emitClose.bind(websocket));
      }
    }
    function sendAfterClose(websocket, data, cb) {
      if (data) {
        const length = isBlob(data) ? data.size : toBuffer(data).length;
        if (websocket._socket) websocket._sender._bufferedBytes += length;
        else websocket._bufferedAmount += length;
      }
      if (cb) {
        const err = new Error(
          `WebSocket is not open: readyState ${websocket.readyState} (${readyStates[websocket.readyState]})`
        );
        process.nextTick(cb, err);
      }
    }
    function receiverOnConclude(code, reason) {
      const websocket = this[kWebSocket];
      websocket._closeFrameReceived = true;
      websocket._closeCode = code;
      if (reason.length === 0) {
        websocket._closeMessage = EMPTY_BUFFER;
      } else {
        websocket._closeMessage = Buffer.allocUnsafeSlow(reason.length);
        websocket._closeMessage.set(reason);
      }
      if (websocket._socket[kWebSocket] === void 0) return;
      websocket._socket.removeListener("data", socketOnData);
      process.nextTick(resume, websocket._socket);
      if (code === 1005) websocket.close();
      else websocket.close(code, reason);
    }
    function receiverOnDrain() {
      const websocket = this[kWebSocket];
      if (!websocket.isPaused) websocket._socket.resume();
    }
    function receiverOnError(err) {
      const websocket = this[kWebSocket];
      if (websocket._socket[kWebSocket] !== void 0) {
        websocket._socket.removeListener("data", socketOnData);
        process.nextTick(resume, websocket._socket);
        websocket.close(err[kStatusCode]);
      }
      if (!websocket._errorEmitted) {
        websocket._errorEmitted = true;
        websocket.emit("error", err);
      }
    }
    function receiverOnFinish() {
      this[kWebSocket].emitClose();
    }
    function receiverOnMessage(data, isBinary) {
      this[kWebSocket].emit("message", data, isBinary);
    }
    function receiverOnPing(data) {
      const websocket = this[kWebSocket];
      if (websocket._autoPong && websocket.readyState === WebSocket2.OPEN) {
        if (websocket._maxPendingAutoPongs > 0 && websocket._pendingAutoPongs >= websocket._maxPendingAutoPongs) {
          websocket.terminate();
        } else {
          websocket._pendingAutoPongs++;
          websocket.pong(data, !this._isServer, websocket._autoPongComplete);
        }
      }
      websocket.emit("ping", data);
    }
    function autoPongComplete(websocket) {
      websocket._pendingAutoPongs--;
    }
    function receiverOnPong(data) {
      this[kWebSocket].emit("pong", data);
    }
    function resume(stream) {
      stream.resume();
    }
    function senderOnError(err) {
      const websocket = this[kWebSocket];
      if (websocket.readyState === WebSocket2.CLOSED) return;
      if (websocket.readyState === WebSocket2.OPEN) {
        websocket._readyState = WebSocket2.CLOSING;
        setCloseTimer(websocket);
      }
      this._socket.end();
      if (!websocket._errorEmitted) {
        websocket._errorEmitted = true;
        websocket.emit("error", err);
      }
    }
    function setCloseTimer(websocket) {
      websocket._closeTimer = setTimeout(
        websocket._socket.destroy.bind(websocket._socket),
        websocket._closeTimeout
      );
    }
    function socketOnClose() {
      const websocket = this[kWebSocket];
      this.removeListener("close", socketOnClose);
      this.removeListener("data", socketOnData);
      this.removeListener("end", socketOnEnd);
      websocket._readyState = WebSocket2.CLOSING;
      if (!this._readableState.endEmitted && !websocket._closeFrameReceived && !websocket._receiver._writableState.errorEmitted && this._readableState.length !== 0) {
        const chunk = this.read(this._readableState.length);
        websocket._receiver.write(chunk);
      }
      websocket._receiver.end();
      this[kWebSocket] = void 0;
      clearTimeout(websocket._closeTimer);
      if (websocket._receiver._writableState.finished || websocket._receiver._writableState.errorEmitted) {
        websocket.emitClose();
      } else {
        websocket._receiver.on("error", receiverOnFinish);
        websocket._receiver.on("finish", receiverOnFinish);
      }
    }
    function socketOnData(chunk) {
      if (!this[kWebSocket]._receiver.write(chunk)) {
        this.pause();
      }
    }
    function socketOnEnd() {
      const websocket = this[kWebSocket];
      websocket._readyState = WebSocket2.CLOSING;
      websocket._receiver.end();
      this.end();
    }
    function socketOnError() {
      const websocket = this[kWebSocket];
      this.removeListener("error", socketOnError);
      this.on("error", NOOP);
      if (websocket) {
        websocket._readyState = WebSocket2.CLOSING;
        this.destroy();
      }
    }
  }
});

// ../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/stream.js
var require_stream = __commonJS({
  "../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/stream.js"(exports, module) {
    "use strict";
    var WebSocket2 = require_websocket();
    var { Duplex } = __require("stream");
    function emitClose(stream) {
      stream.emit("close");
    }
    function duplexOnEnd() {
      if (!this.destroyed && this._writableState.finished) {
        this.destroy();
      }
    }
    function duplexOnError(err) {
      this.removeListener("error", duplexOnError);
      this.destroy();
      if (this.listenerCount("error") === 0) {
        this.emit("error", err);
      }
    }
    function createWebSocketStream2(ws, options) {
      let terminateOnDestroy = true;
      const duplex = new Duplex({
        ...options,
        autoDestroy: false,
        emitClose: false,
        objectMode: false,
        writableObjectMode: false
      });
      ws.on("message", function message(msg, isBinary) {
        const data = !isBinary && duplex._readableState.objectMode ? msg.toString() : msg;
        if (!duplex.push(data)) ws.pause();
      });
      ws.once("error", function error(err) {
        if (duplex.destroyed) return;
        terminateOnDestroy = false;
        duplex.destroy(err);
      });
      ws.once("close", function close() {
        if (duplex.destroyed) return;
        duplex.push(null);
      });
      duplex._destroy = function(err, callback) {
        if (ws.readyState === ws.CLOSED) {
          callback(err);
          process.nextTick(emitClose, duplex);
          return;
        }
        let called = false;
        ws.once("error", function error(err2) {
          called = true;
          callback(err2);
        });
        ws.once("close", function close() {
          if (!called) callback(err);
          process.nextTick(emitClose, duplex);
        });
        if (terminateOnDestroy) ws.terminate();
      };
      duplex._final = function(callback) {
        if (ws.readyState === ws.CONNECTING) {
          ws.once("open", function open() {
            duplex._final(callback);
          });
          return;
        }
        if (ws._socket === null) return;
        if (ws._socket._writableState.finished) {
          callback();
          if (duplex._readableState.endEmitted) duplex.destroy();
        } else {
          ws._socket.once("finish", function finish() {
            callback();
          });
          ws.close();
        }
      };
      duplex._read = function() {
        if (ws.isPaused) ws.resume();
      };
      duplex._write = function(chunk, encoding, callback) {
        if (ws.readyState === ws.CONNECTING) {
          ws.once("open", function open() {
            duplex._write(chunk, encoding, callback);
          });
          return;
        }
        ws.send(chunk, callback);
      };
      duplex.on("end", duplexOnEnd);
      duplex.on("error", duplexOnError);
      return duplex;
    }
    module.exports = createWebSocketStream2;
  }
});

// ../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/subprotocol.js
var require_subprotocol = __commonJS({
  "../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/subprotocol.js"(exports, module) {
    "use strict";
    var { tokenChars } = require_validation();
    function parse(header) {
      const protocols = /* @__PURE__ */ new Set();
      let start = -1;
      let end = -1;
      let i = 0;
      for (i; i < header.length; i++) {
        const code = header.charCodeAt(i);
        if (end === -1 && tokenChars[code] === 1) {
          if (start === -1) start = i;
        } else if (i !== 0 && (code === 32 || code === 9)) {
          if (end === -1 && start !== -1) end = i;
        } else if (code === 44) {
          if (start === -1) {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
          if (end === -1) end = i;
          const protocol2 = header.slice(start, end);
          if (protocols.has(protocol2)) {
            throw new SyntaxError(`The "${protocol2}" subprotocol is duplicated`);
          }
          protocols.add(protocol2);
          start = end = -1;
        } else {
          throw new SyntaxError(`Unexpected character at index ${i}`);
        }
      }
      if (start === -1 || end !== -1) {
        throw new SyntaxError("Unexpected end of input");
      }
      const protocol = header.slice(start, i);
      if (protocols.has(protocol)) {
        throw new SyntaxError(`The "${protocol}" subprotocol is duplicated`);
      }
      protocols.add(protocol);
      return protocols;
    }
    module.exports = { parse };
  }
});

// ../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/websocket-server.js
var require_websocket_server = __commonJS({
  "../node_modules/.pnpm/ws@8.23.2/node_modules/ws/lib/websocket-server.js"(exports, module) {
    "use strict";
    var EventEmitter = __require("events");
    var http2 = __require("http");
    var { Duplex } = __require("stream");
    var { createHash } = __require("crypto");
    var extension2 = require_extension();
    var PerMessageDeflate2 = require_permessage_deflate();
    var subprotocol2 = require_subprotocol();
    var WebSocket2 = require_websocket();
    var { CLOSE_TIMEOUT, GUID, kWebSocket } = require_constants();
    var keyRegex = /^[+/0-9A-Za-z]{22}==$/;
    var RUNNING = 0;
    var CLOSING = 1;
    var CLOSED = 2;
    var WebSocketServer2 = class extends EventEmitter {
      /**
       * Create a `WebSocketServer` instance.
       *
       * @param {Object} options Configuration options
       * @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {Boolean} [options.autoPong=true] Specifies whether or not to
       *     automatically send a pong in response to a ping
       * @param {Number} [options.backlog=511] The maximum length of the queue of
       *     pending connections
       * @param {Boolean} [options.clientTracking=true] Specifies whether or not to
       *     track clients
       * @param {Number} [options.closeTimeout=30000] Duration in milliseconds to
       *     wait for the closing handshake to finish after `websocket.close()` is
       *     called
       * @param {Function} [options.handleProtocols] A hook to handle protocols
       * @param {String} [options.host] The hostname where to bind the server
       * @param {Number} [options.maxBufferedChunks=262144] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=16384] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=104857600] The maximum allowed message
       *     size
       * @param {Number} [options.maxPendingAutoPongs=60] The maximum number of
       *     pending automatic pongs
       * @param {Boolean} [options.noServer=false] Enable no server mode
       * @param {String} [options.path] Accept only connections matching this path
       * @param {(Boolean|Object)} [options.perMessageDeflate=false] Enable/disable
       *     permessage-deflate
       * @param {Number} [options.port] The port where to bind the server
       * @param {(http.Server|https.Server)} [options.server] A pre-created HTTP/S
       *     server to use
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       * @param {Function} [options.verifyClient] A hook to reject connections
       * @param {Function} [options.WebSocket=WebSocket] Specifies the `WebSocket`
       *     class to use. It must be the `WebSocket` class or class that extends it
       * @param {Function} [callback] A listener for the `listening` event
       */
      constructor(options, callback) {
        super();
        options = {
          allowSynchronousEvents: true,
          autoPong: true,
          maxBufferedChunks: 256 * 1024,
          maxFragments: 16 * 1024,
          maxPayload: 100 * 1024 * 1024,
          maxPendingAutoPongs: 60,
          skipUTF8Validation: false,
          perMessageDeflate: false,
          handleProtocols: null,
          clientTracking: true,
          closeTimeout: CLOSE_TIMEOUT,
          verifyClient: null,
          noServer: false,
          backlog: null,
          // use default (511 as implemented in net.js)
          server: null,
          host: null,
          path: null,
          port: null,
          WebSocket: WebSocket2,
          ...options
        };
        if (options.port == null && !options.server && !options.noServer || options.port != null && (options.server || options.noServer) || options.server && options.noServer) {
          throw new TypeError(
            'One and only one of the "port", "server", or "noServer" options must be specified'
          );
        }
        if (options.port != null) {
          this._server = http2.createServer((req, res) => {
            const body = http2.STATUS_CODES[426];
            res.writeHead(426, {
              "Content-Length": body.length,
              "Content-Type": "text/plain"
            });
            res.end(body);
          });
          this._server.listen(
            options.port,
            options.host,
            options.backlog,
            callback
          );
        } else if (options.server) {
          this._server = options.server;
        }
        if (this._server) {
          const emitConnection = this.emit.bind(this, "connection");
          this._removeListeners = addListeners(this._server, {
            listening: this.emit.bind(this, "listening"),
            error: this.emit.bind(this, "error"),
            upgrade: (req, socket, head) => {
              this.handleUpgrade(req, socket, head, emitConnection);
            }
          });
        }
        if (options.perMessageDeflate === true) options.perMessageDeflate = {};
        if (options.clientTracking) {
          this.clients = /* @__PURE__ */ new Set();
          this._shouldEmitClose = false;
        }
        this.options = options;
        this._state = RUNNING;
      }
      /**
       * Returns the bound address, the address family name, and port of the server
       * as reported by the operating system if listening on an IP socket.
       * If the server is listening on a pipe or UNIX domain socket, the name is
       * returned as a string.
       *
       * @return {(Object|String|null)} The address of the server
       * @public
       */
      address() {
        if (this.options.noServer) {
          throw new Error('The server is operating in "noServer" mode');
        }
        if (!this._server) return null;
        return this._server.address();
      }
      /**
       * Stop the server from accepting new connections and emit the `'close'` event
       * when all existing connections are closed.
       *
       * @param {Function} [cb] A one-time listener for the `'close'` event
       * @public
       */
      close(cb) {
        if (this._state === CLOSED) {
          if (cb) {
            this.once("close", () => {
              cb(new Error("The server is not running"));
            });
          }
          process.nextTick(emitClose, this);
          return;
        }
        if (cb) this.once("close", cb);
        if (this._state === CLOSING) return;
        this._state = CLOSING;
        if (this.options.noServer || this.options.server) {
          if (this._server) {
            this._removeListeners();
            this._removeListeners = this._server = null;
          }
          if (this.clients) {
            if (!this.clients.size) {
              process.nextTick(emitClose, this);
            } else {
              this._shouldEmitClose = true;
            }
          } else {
            process.nextTick(emitClose, this);
          }
        } else {
          const server = this._server;
          this._removeListeners();
          this._removeListeners = this._server = null;
          server.close(() => {
            emitClose(this);
          });
        }
      }
      /**
       * See if a given request should be handled by this server instance.
       *
       * @param {http.IncomingMessage} req Request object to inspect
       * @return {Boolean} `true` if the request is valid, else `false`
       * @public
       */
      shouldHandle(req) {
        if (this.options.path) {
          const index = req.url.indexOf("?");
          const pathname = index !== -1 ? req.url.slice(0, index) : req.url;
          if (pathname !== this.options.path) return false;
        }
        return true;
      }
      /**
       * Handle a HTTP Upgrade request.
       *
       * @param {http.IncomingMessage} req The request object
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Function} cb Callback
       * @public
       */
      handleUpgrade(req, socket, head, cb) {
        socket.on("error", socketOnError);
        const key = req.headers["sec-websocket-key"];
        const upgrade = req.headers.upgrade;
        const version = req.headers["sec-websocket-version"];
        if (req.method !== "GET") {
          const message = "Invalid HTTP method";
          abortHandshakeOrEmitwsClientError(this, req, socket, 405, message);
          return;
        }
        if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
          const message = "Invalid Upgrade header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
          return;
        }
        if (key === void 0 || !keyRegex.test(key)) {
          const message = "Missing or invalid Sec-WebSocket-Key header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
          return;
        }
        if (version !== "13" && version !== "8") {
          const message = "Missing or invalid Sec-WebSocket-Version header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message, {
            "Sec-WebSocket-Version": "13, 8"
          });
          return;
        }
        if (!this.shouldHandle(req)) {
          abortHandshake(socket, 400);
          return;
        }
        const secWebSocketProtocol = req.headers["sec-websocket-protocol"];
        let protocols = /* @__PURE__ */ new Set();
        if (secWebSocketProtocol !== void 0) {
          try {
            protocols = subprotocol2.parse(secWebSocketProtocol);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Protocol header";
            abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
            return;
          }
        }
        const secWebSocketExtensions = req.headers["sec-websocket-extensions"];
        const extensions = {};
        if (this.options.perMessageDeflate && secWebSocketExtensions !== void 0) {
          const perMessageDeflate = new PerMessageDeflate2({
            ...this.options.perMessageDeflate,
            isServer: true,
            maxPayload: this.options.maxPayload
          });
          try {
            const offers = extension2.parse(secWebSocketExtensions);
            if (offers[PerMessageDeflate2.extensionName]) {
              perMessageDeflate.accept(offers[PerMessageDeflate2.extensionName]);
              extensions[PerMessageDeflate2.extensionName] = perMessageDeflate;
            }
          } catch (err) {
            const message = "Invalid or unacceptable Sec-WebSocket-Extensions header";
            abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
            return;
          }
        }
        if (this.options.verifyClient) {
          const info = {
            origin: req.headers[`${version === "8" ? "sec-websocket-origin" : "origin"}`],
            secure: !!(req.socket.authorized || req.socket.encrypted),
            req
          };
          if (this.options.verifyClient.length === 2) {
            this.options.verifyClient(info, (verified, code, message, headers) => {
              if (!verified) {
                return abortHandshake(socket, code || 401, message, headers);
              }
              this.completeUpgrade(
                extensions,
                key,
                protocols,
                req,
                socket,
                head,
                cb
              );
            });
            return;
          }
          if (!this.options.verifyClient(info)) return abortHandshake(socket, 401);
        }
        this.completeUpgrade(extensions, key, protocols, req, socket, head, cb);
      }
      /**
       * Upgrade the connection to WebSocket.
       *
       * @param {Object} extensions The accepted extensions
       * @param {String} key The value of the `Sec-WebSocket-Key` header
       * @param {Set} protocols The subprotocols
       * @param {http.IncomingMessage} req The request object
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Function} cb Callback
       * @throws {Error} If called more than once with the same socket
       * @private
       */
      completeUpgrade(extensions, key, protocols, req, socket, head, cb) {
        if (!socket.readable || !socket.writable) return socket.destroy();
        if (socket[kWebSocket]) {
          throw new Error(
            "server.handleUpgrade() was called more than once with the same socket, possibly due to a misconfiguration"
          );
        }
        if (this._state > RUNNING) return abortHandshake(socket, 503);
        const digest = createHash("sha1").update(key + GUID).digest("base64");
        const headers = [
          "HTTP/1.1 101 Switching Protocols",
          "Upgrade: websocket",
          "Connection: Upgrade",
          `Sec-WebSocket-Accept: ${digest}`
        ];
        const ws = new this.options.WebSocket(null, void 0, this.options);
        if (protocols.size) {
          const protocol = this.options.handleProtocols ? this.options.handleProtocols(protocols, req) : protocols.values().next().value;
          if (protocol) {
            headers.push(`Sec-WebSocket-Protocol: ${protocol}`);
            ws._protocol = protocol;
          }
        }
        if (extensions[PerMessageDeflate2.extensionName]) {
          const params = extensions[PerMessageDeflate2.extensionName].params;
          const value = extension2.format({
            [PerMessageDeflate2.extensionName]: [params]
          });
          headers.push(`Sec-WebSocket-Extensions: ${value}`);
          ws._extensions = extensions;
        }
        this.emit("headers", headers, req);
        socket.write(headers.concat("\r\n").join("\r\n"));
        socket.removeListener("error", socketOnError);
        ws.setSocket(socket, head, {
          allowSynchronousEvents: this.options.allowSynchronousEvents,
          maxBufferedChunks: this.options.maxBufferedChunks,
          maxFragments: this.options.maxFragments,
          maxPayload: this.options.maxPayload,
          skipUTF8Validation: this.options.skipUTF8Validation
        });
        if (this.clients) {
          this.clients.add(ws);
          ws.on("close", () => {
            this.clients.delete(ws);
            if (this._shouldEmitClose && !this.clients.size) {
              process.nextTick(emitClose, this);
            }
          });
        }
        cb(ws, req);
      }
    };
    module.exports = WebSocketServer2;
    function addListeners(server, map) {
      for (const event of Object.keys(map)) server.on(event, map[event]);
      return function removeListeners() {
        for (const event of Object.keys(map)) {
          server.removeListener(event, map[event]);
        }
      };
    }
    function emitClose(server) {
      server._state = CLOSED;
      server.emit("close");
    }
    function socketOnError() {
      this.destroy();
    }
    function abortHandshake(socket, code, message, headers) {
      message = message || http2.STATUS_CODES[code];
      headers = {
        Connection: "close",
        "Content-Type": "text/html",
        "Content-Length": Buffer.byteLength(message),
        ...headers
      };
      socket.once("finish", socket.destroy);
      socket.end(
        `HTTP/1.1 ${code} ${http2.STATUS_CODES[code]}\r
` + Object.keys(headers).map((h) => `${h}: ${headers[h]}`).join("\r\n") + "\r\n\r\n" + message
      );
    }
    function abortHandshakeOrEmitwsClientError(server, req, socket, code, message, headers) {
      if (server.listenerCount("wsClientError")) {
        const err = new Error(message);
        Error.captureStackTrace(err, abortHandshakeOrEmitwsClientError);
        server.emit("wsClientError", err, socket, req);
      } else {
        abortHandshake(socket, code, message, headers);
      }
    }
  }
});

// src/worker.ts
import { existsSync as existsSync3 } from "node:fs";
import path5 from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";

// ../node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/external.js
var external_exports = {};
__export(external_exports, {
  BRAND: () => BRAND,
  DIRTY: () => DIRTY,
  EMPTY_PATH: () => EMPTY_PATH,
  INVALID: () => INVALID,
  NEVER: () => NEVER,
  OK: () => OK,
  ParseStatus: () => ParseStatus,
  Schema: () => ZodType,
  ZodAny: () => ZodAny,
  ZodArray: () => ZodArray,
  ZodBigInt: () => ZodBigInt,
  ZodBoolean: () => ZodBoolean,
  ZodBranded: () => ZodBranded,
  ZodCatch: () => ZodCatch,
  ZodDate: () => ZodDate,
  ZodDefault: () => ZodDefault,
  ZodDiscriminatedUnion: () => ZodDiscriminatedUnion,
  ZodEffects: () => ZodEffects,
  ZodEnum: () => ZodEnum,
  ZodError: () => ZodError,
  ZodFirstPartyTypeKind: () => ZodFirstPartyTypeKind,
  ZodFunction: () => ZodFunction,
  ZodIntersection: () => ZodIntersection,
  ZodIssueCode: () => ZodIssueCode,
  ZodLazy: () => ZodLazy,
  ZodLiteral: () => ZodLiteral,
  ZodMap: () => ZodMap,
  ZodNaN: () => ZodNaN,
  ZodNativeEnum: () => ZodNativeEnum,
  ZodNever: () => ZodNever,
  ZodNull: () => ZodNull,
  ZodNullable: () => ZodNullable,
  ZodNumber: () => ZodNumber,
  ZodObject: () => ZodObject,
  ZodOptional: () => ZodOptional,
  ZodParsedType: () => ZodParsedType,
  ZodPipeline: () => ZodPipeline,
  ZodPromise: () => ZodPromise,
  ZodReadonly: () => ZodReadonly,
  ZodRecord: () => ZodRecord,
  ZodSchema: () => ZodType,
  ZodSet: () => ZodSet,
  ZodString: () => ZodString,
  ZodSymbol: () => ZodSymbol,
  ZodTransformer: () => ZodEffects,
  ZodTuple: () => ZodTuple,
  ZodType: () => ZodType,
  ZodUndefined: () => ZodUndefined,
  ZodUnion: () => ZodUnion,
  ZodUnknown: () => ZodUnknown,
  ZodVoid: () => ZodVoid,
  addIssueToContext: () => addIssueToContext,
  any: () => anyType,
  array: () => arrayType,
  bigint: () => bigIntType,
  boolean: () => booleanType,
  coerce: () => coerce,
  custom: () => custom,
  date: () => dateType,
  datetimeRegex: () => datetimeRegex,
  defaultErrorMap: () => en_default,
  discriminatedUnion: () => discriminatedUnionType,
  effect: () => effectsType,
  enum: () => enumType,
  function: () => functionType,
  getErrorMap: () => getErrorMap,
  getParsedType: () => getParsedType,
  instanceof: () => instanceOfType,
  intersection: () => intersectionType,
  isAborted: () => isAborted,
  isAsync: () => isAsync,
  isDirty: () => isDirty,
  isValid: () => isValid,
  late: () => late,
  lazy: () => lazyType,
  literal: () => literalType,
  makeIssue: () => makeIssue,
  map: () => mapType,
  nan: () => nanType,
  nativeEnum: () => nativeEnumType,
  never: () => neverType,
  null: () => nullType,
  nullable: () => nullableType,
  number: () => numberType,
  object: () => objectType,
  objectUtil: () => objectUtil,
  oboolean: () => oboolean,
  onumber: () => onumber,
  optional: () => optionalType,
  ostring: () => ostring,
  pipeline: () => pipelineType,
  preprocess: () => preprocessType,
  promise: () => promiseType,
  quotelessJson: () => quotelessJson,
  record: () => recordType,
  set: () => setType,
  setErrorMap: () => setErrorMap,
  strictObject: () => strictObjectType,
  string: () => stringType,
  symbol: () => symbolType,
  transformer: () => effectsType,
  tuple: () => tupleType,
  undefined: () => undefinedType,
  union: () => unionType,
  unknown: () => unknownType,
  util: () => util,
  void: () => voidType
});

// ../node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/helpers/util.js
var util;
(function(util2) {
  util2.assertEqual = (_) => {
  };
  function assertIs(_arg) {
  }
  util2.assertIs = assertIs;
  function assertNever(_x) {
    throw new Error();
  }
  util2.assertNever = assertNever;
  util2.arrayToEnum = (items) => {
    const obj = {};
    for (const item of items) {
      obj[item] = item;
    }
    return obj;
  };
  util2.getValidEnumValues = (obj) => {
    const validKeys = util2.objectKeys(obj).filter((k) => typeof obj[obj[k]] !== "number");
    const filtered = {};
    for (const k of validKeys) {
      filtered[k] = obj[k];
    }
    return util2.objectValues(filtered);
  };
  util2.objectValues = (obj) => {
    return util2.objectKeys(obj).map(function(e) {
      return obj[e];
    });
  };
  util2.objectKeys = typeof Object.keys === "function" ? (obj) => Object.keys(obj) : (object) => {
    const keys = [];
    for (const key in object) {
      if (Object.prototype.hasOwnProperty.call(object, key)) {
        keys.push(key);
      }
    }
    return keys;
  };
  util2.find = (arr, checker) => {
    for (const item of arr) {
      if (checker(item))
        return item;
    }
    return void 0;
  };
  util2.isInteger = typeof Number.isInteger === "function" ? (val) => Number.isInteger(val) : (val) => typeof val === "number" && Number.isFinite(val) && Math.floor(val) === val;
  function joinValues(array, separator = " | ") {
    return array.map((val) => typeof val === "string" ? `'${val}'` : val).join(separator);
  }
  util2.joinValues = joinValues;
  util2.jsonStringifyReplacer = (_, value) => {
    if (typeof value === "bigint") {
      return value.toString();
    }
    return value;
  };
})(util || (util = {}));
var objectUtil;
(function(objectUtil2) {
  objectUtil2.mergeShapes = (first, second) => {
    return {
      ...first,
      ...second
      // second overwrites first
    };
  };
})(objectUtil || (objectUtil = {}));
var ZodParsedType = util.arrayToEnum([
  "string",
  "nan",
  "number",
  "integer",
  "float",
  "boolean",
  "date",
  "bigint",
  "symbol",
  "function",
  "undefined",
  "null",
  "array",
  "object",
  "unknown",
  "promise",
  "void",
  "never",
  "map",
  "set"
]);
var getParsedType = (data) => {
  const t = typeof data;
  switch (t) {
    case "undefined":
      return ZodParsedType.undefined;
    case "string":
      return ZodParsedType.string;
    case "number":
      return Number.isNaN(data) ? ZodParsedType.nan : ZodParsedType.number;
    case "boolean":
      return ZodParsedType.boolean;
    case "function":
      return ZodParsedType.function;
    case "bigint":
      return ZodParsedType.bigint;
    case "symbol":
      return ZodParsedType.symbol;
    case "object":
      if (Array.isArray(data)) {
        return ZodParsedType.array;
      }
      if (data === null) {
        return ZodParsedType.null;
      }
      if (data.then && typeof data.then === "function" && data.catch && typeof data.catch === "function") {
        return ZodParsedType.promise;
      }
      if (typeof Map !== "undefined" && data instanceof Map) {
        return ZodParsedType.map;
      }
      if (typeof Set !== "undefined" && data instanceof Set) {
        return ZodParsedType.set;
      }
      if (typeof Date !== "undefined" && data instanceof Date) {
        return ZodParsedType.date;
      }
      return ZodParsedType.object;
    default:
      return ZodParsedType.unknown;
  }
};

// ../node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/ZodError.js
var ZodIssueCode = util.arrayToEnum([
  "invalid_type",
  "invalid_literal",
  "custom",
  "invalid_union",
  "invalid_union_discriminator",
  "invalid_enum_value",
  "unrecognized_keys",
  "invalid_arguments",
  "invalid_return_type",
  "invalid_date",
  "invalid_string",
  "too_small",
  "too_big",
  "invalid_intersection_types",
  "not_multiple_of",
  "not_finite"
]);
var quotelessJson = (obj) => {
  const json = JSON.stringify(obj, null, 2);
  return json.replace(/"([^"]+)":/g, "$1:");
};
var ZodError = class _ZodError extends Error {
  get errors() {
    return this.issues;
  }
  constructor(issues) {
    super();
    this.issues = [];
    this.addIssue = (sub) => {
      this.issues = [...this.issues, sub];
    };
    this.addIssues = (subs = []) => {
      this.issues = [...this.issues, ...subs];
    };
    const actualProto = new.target.prototype;
    if (Object.setPrototypeOf) {
      Object.setPrototypeOf(this, actualProto);
    } else {
      this.__proto__ = actualProto;
    }
    this.name = "ZodError";
    this.issues = issues;
  }
  format(_mapper) {
    const mapper = _mapper || function(issue) {
      return issue.message;
    };
    const fieldErrors = { _errors: [] };
    const processError = (error) => {
      for (const issue of error.issues) {
        if (issue.code === "invalid_union") {
          issue.unionErrors.map(processError);
        } else if (issue.code === "invalid_return_type") {
          processError(issue.returnTypeError);
        } else if (issue.code === "invalid_arguments") {
          processError(issue.argumentsError);
        } else if (issue.path.length === 0) {
          fieldErrors._errors.push(mapper(issue));
        } else {
          let curr = fieldErrors;
          let i = 0;
          while (i < issue.path.length) {
            const el = issue.path[i];
            const terminal = i === issue.path.length - 1;
            if (!terminal) {
              curr[el] = curr[el] || { _errors: [] };
            } else {
              curr[el] = curr[el] || { _errors: [] };
              curr[el]._errors.push(mapper(issue));
            }
            curr = curr[el];
            i++;
          }
        }
      }
    };
    processError(this);
    return fieldErrors;
  }
  static assert(value) {
    if (!(value instanceof _ZodError)) {
      throw new Error(`Not a ZodError: ${value}`);
    }
  }
  toString() {
    return this.message;
  }
  get message() {
    return JSON.stringify(this.issues, util.jsonStringifyReplacer, 2);
  }
  get isEmpty() {
    return this.issues.length === 0;
  }
  flatten(mapper = (issue) => issue.message) {
    const fieldErrors = {};
    const formErrors = [];
    for (const sub of this.issues) {
      if (sub.path.length > 0) {
        const firstEl = sub.path[0];
        fieldErrors[firstEl] = fieldErrors[firstEl] || [];
        fieldErrors[firstEl].push(mapper(sub));
      } else {
        formErrors.push(mapper(sub));
      }
    }
    return { formErrors, fieldErrors };
  }
  get formErrors() {
    return this.flatten();
  }
};
ZodError.create = (issues) => {
  const error = new ZodError(issues);
  return error;
};

// ../node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/locales/en.js
var errorMap = (issue, _ctx) => {
  let message;
  switch (issue.code) {
    case ZodIssueCode.invalid_type:
      if (issue.received === ZodParsedType.undefined) {
        message = "Required";
      } else {
        message = `Expected ${issue.expected}, received ${issue.received}`;
      }
      break;
    case ZodIssueCode.invalid_literal:
      message = `Invalid literal value, expected ${JSON.stringify(issue.expected, util.jsonStringifyReplacer)}`;
      break;
    case ZodIssueCode.unrecognized_keys:
      message = `Unrecognized key(s) in object: ${util.joinValues(issue.keys, ", ")}`;
      break;
    case ZodIssueCode.invalid_union:
      message = `Invalid input`;
      break;
    case ZodIssueCode.invalid_union_discriminator:
      message = `Invalid discriminator value. Expected ${util.joinValues(issue.options)}`;
      break;
    case ZodIssueCode.invalid_enum_value:
      message = `Invalid enum value. Expected ${util.joinValues(issue.options)}, received '${issue.received}'`;
      break;
    case ZodIssueCode.invalid_arguments:
      message = `Invalid function arguments`;
      break;
    case ZodIssueCode.invalid_return_type:
      message = `Invalid function return type`;
      break;
    case ZodIssueCode.invalid_date:
      message = `Invalid date`;
      break;
    case ZodIssueCode.invalid_string:
      if (typeof issue.validation === "object") {
        if ("includes" in issue.validation) {
          message = `Invalid input: must include "${issue.validation.includes}"`;
          if (typeof issue.validation.position === "number") {
            message = `${message} at one or more positions greater than or equal to ${issue.validation.position}`;
          }
        } else if ("startsWith" in issue.validation) {
          message = `Invalid input: must start with "${issue.validation.startsWith}"`;
        } else if ("endsWith" in issue.validation) {
          message = `Invalid input: must end with "${issue.validation.endsWith}"`;
        } else {
          util.assertNever(issue.validation);
        }
      } else if (issue.validation !== "regex") {
        message = `Invalid ${issue.validation}`;
      } else {
        message = "Invalid";
      }
      break;
    case ZodIssueCode.too_small:
      if (issue.type === "array")
        message = `Array must contain ${issue.exact ? "exactly" : issue.inclusive ? `at least` : `more than`} ${issue.minimum} element(s)`;
      else if (issue.type === "string")
        message = `String must contain ${issue.exact ? "exactly" : issue.inclusive ? `at least` : `over`} ${issue.minimum} character(s)`;
      else if (issue.type === "number")
        message = `Number must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${issue.minimum}`;
      else if (issue.type === "bigint")
        message = `Number must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${issue.minimum}`;
      else if (issue.type === "date")
        message = `Date must be ${issue.exact ? `exactly equal to ` : issue.inclusive ? `greater than or equal to ` : `greater than `}${new Date(Number(issue.minimum))}`;
      else
        message = "Invalid input";
      break;
    case ZodIssueCode.too_big:
      if (issue.type === "array")
        message = `Array must contain ${issue.exact ? `exactly` : issue.inclusive ? `at most` : `less than`} ${issue.maximum} element(s)`;
      else if (issue.type === "string")
        message = `String must contain ${issue.exact ? `exactly` : issue.inclusive ? `at most` : `under`} ${issue.maximum} character(s)`;
      else if (issue.type === "number")
        message = `Number must be ${issue.exact ? `exactly` : issue.inclusive ? `less than or equal to` : `less than`} ${issue.maximum}`;
      else if (issue.type === "bigint")
        message = `BigInt must be ${issue.exact ? `exactly` : issue.inclusive ? `less than or equal to` : `less than`} ${issue.maximum}`;
      else if (issue.type === "date")
        message = `Date must be ${issue.exact ? `exactly` : issue.inclusive ? `smaller than or equal to` : `smaller than`} ${new Date(Number(issue.maximum))}`;
      else
        message = "Invalid input";
      break;
    case ZodIssueCode.custom:
      message = `Invalid input`;
      break;
    case ZodIssueCode.invalid_intersection_types:
      message = `Intersection results could not be merged`;
      break;
    case ZodIssueCode.not_multiple_of:
      message = `Number must be a multiple of ${issue.multipleOf}`;
      break;
    case ZodIssueCode.not_finite:
      message = "Number must be finite";
      break;
    default:
      message = _ctx.defaultError;
      util.assertNever(issue);
  }
  return { message };
};
var en_default = errorMap;

// ../node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/errors.js
var overrideErrorMap = en_default;
function setErrorMap(map) {
  overrideErrorMap = map;
}
function getErrorMap() {
  return overrideErrorMap;
}

// ../node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/helpers/parseUtil.js
var makeIssue = (params) => {
  const { data, path: path6, errorMaps, issueData } = params;
  const fullPath = [...path6, ...issueData.path || []];
  const fullIssue = {
    ...issueData,
    path: fullPath
  };
  if (issueData.message !== void 0) {
    return {
      ...issueData,
      path: fullPath,
      message: issueData.message
    };
  }
  let errorMessage = "";
  const maps = errorMaps.filter((m) => !!m).slice().reverse();
  for (const map of maps) {
    errorMessage = map(fullIssue, { data, defaultError: errorMessage }).message;
  }
  return {
    ...issueData,
    path: fullPath,
    message: errorMessage
  };
};
var EMPTY_PATH = [];
function addIssueToContext(ctx, issueData) {
  const overrideMap = getErrorMap();
  const issue = makeIssue({
    issueData,
    data: ctx.data,
    path: ctx.path,
    errorMaps: [
      ctx.common.contextualErrorMap,
      // contextual error map is first priority
      ctx.schemaErrorMap,
      // then schema-bound map if available
      overrideMap,
      // then global override map
      overrideMap === en_default ? void 0 : en_default
      // then global default map
    ].filter((x) => !!x)
  });
  ctx.common.issues.push(issue);
}
var ParseStatus = class _ParseStatus {
  constructor() {
    this.value = "valid";
  }
  dirty() {
    if (this.value === "valid")
      this.value = "dirty";
  }
  abort() {
    if (this.value !== "aborted")
      this.value = "aborted";
  }
  static mergeArray(status, results) {
    const arrayValue = [];
    for (const s of results) {
      if (s.status === "aborted")
        return INVALID;
      if (s.status === "dirty")
        status.dirty();
      arrayValue.push(s.value);
    }
    return { status: status.value, value: arrayValue };
  }
  static async mergeObjectAsync(status, pairs) {
    const syncPairs = [];
    for (const pair of pairs) {
      const key = await pair.key;
      const value = await pair.value;
      syncPairs.push({
        key,
        value
      });
    }
    return _ParseStatus.mergeObjectSync(status, syncPairs);
  }
  static mergeObjectSync(status, pairs) {
    const finalObject = {};
    for (const pair of pairs) {
      const { key, value } = pair;
      if (key.status === "aborted")
        return INVALID;
      if (value.status === "aborted")
        return INVALID;
      if (key.status === "dirty")
        status.dirty();
      if (value.status === "dirty")
        status.dirty();
      if (key.value !== "__proto__" && (typeof value.value !== "undefined" || pair.alwaysSet)) {
        finalObject[key.value] = value.value;
      }
    }
    return { status: status.value, value: finalObject };
  }
};
var INVALID = Object.freeze({
  status: "aborted"
});
var DIRTY = (value) => ({ status: "dirty", value });
var OK = (value) => ({ status: "valid", value });
var isAborted = (x) => x.status === "aborted";
var isDirty = (x) => x.status === "dirty";
var isValid = (x) => x.status === "valid";
var isAsync = (x) => typeof Promise !== "undefined" && x instanceof Promise;

// ../node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/helpers/errorUtil.js
var errorUtil;
(function(errorUtil2) {
  errorUtil2.errToObj = (message) => typeof message === "string" ? { message } : message || {};
  errorUtil2.toString = (message) => typeof message === "string" ? message : message?.message;
})(errorUtil || (errorUtil = {}));

// ../node_modules/.pnpm/zod@3.25.76/node_modules/zod/v3/types.js
var ParseInputLazyPath = class {
  constructor(parent, value, path6, key) {
    this._cachedPath = [];
    this.parent = parent;
    this.data = value;
    this._path = path6;
    this._key = key;
  }
  get path() {
    if (!this._cachedPath.length) {
      if (Array.isArray(this._key)) {
        this._cachedPath.push(...this._path, ...this._key);
      } else {
        this._cachedPath.push(...this._path, this._key);
      }
    }
    return this._cachedPath;
  }
};
var handleResult = (ctx, result) => {
  if (isValid(result)) {
    return { success: true, data: result.value };
  } else {
    if (!ctx.common.issues.length) {
      throw new Error("Validation failed but no issues detected.");
    }
    return {
      success: false,
      get error() {
        if (this._error)
          return this._error;
        const error = new ZodError(ctx.common.issues);
        this._error = error;
        return this._error;
      }
    };
  }
};
function processCreateParams(params) {
  if (!params)
    return {};
  const { errorMap: errorMap2, invalid_type_error, required_error, description } = params;
  if (errorMap2 && (invalid_type_error || required_error)) {
    throw new Error(`Can't use "invalid_type_error" or "required_error" in conjunction with custom error map.`);
  }
  if (errorMap2)
    return { errorMap: errorMap2, description };
  const customMap = (iss, ctx) => {
    const { message } = params;
    if (iss.code === "invalid_enum_value") {
      return { message: message ?? ctx.defaultError };
    }
    if (typeof ctx.data === "undefined") {
      return { message: message ?? required_error ?? ctx.defaultError };
    }
    if (iss.code !== "invalid_type")
      return { message: ctx.defaultError };
    return { message: message ?? invalid_type_error ?? ctx.defaultError };
  };
  return { errorMap: customMap, description };
}
var ZodType = class {
  get description() {
    return this._def.description;
  }
  _getType(input) {
    return getParsedType(input.data);
  }
  _getOrReturnCtx(input, ctx) {
    return ctx || {
      common: input.parent.common,
      data: input.data,
      parsedType: getParsedType(input.data),
      schemaErrorMap: this._def.errorMap,
      path: input.path,
      parent: input.parent
    };
  }
  _processInputParams(input) {
    return {
      status: new ParseStatus(),
      ctx: {
        common: input.parent.common,
        data: input.data,
        parsedType: getParsedType(input.data),
        schemaErrorMap: this._def.errorMap,
        path: input.path,
        parent: input.parent
      }
    };
  }
  _parseSync(input) {
    const result = this._parse(input);
    if (isAsync(result)) {
      throw new Error("Synchronous parse encountered promise.");
    }
    return result;
  }
  _parseAsync(input) {
    const result = this._parse(input);
    return Promise.resolve(result);
  }
  parse(data, params) {
    const result = this.safeParse(data, params);
    if (result.success)
      return result.data;
    throw result.error;
  }
  safeParse(data, params) {
    const ctx = {
      common: {
        issues: [],
        async: params?.async ?? false,
        contextualErrorMap: params?.errorMap
      },
      path: params?.path || [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    };
    const result = this._parseSync({ data, path: ctx.path, parent: ctx });
    return handleResult(ctx, result);
  }
  "~validate"(data) {
    const ctx = {
      common: {
        issues: [],
        async: !!this["~standard"].async
      },
      path: [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    };
    if (!this["~standard"].async) {
      try {
        const result = this._parseSync({ data, path: [], parent: ctx });
        return isValid(result) ? {
          value: result.value
        } : {
          issues: ctx.common.issues
        };
      } catch (err) {
        if (err?.message?.toLowerCase()?.includes("encountered")) {
          this["~standard"].async = true;
        }
        ctx.common = {
          issues: [],
          async: true
        };
      }
    }
    return this._parseAsync({ data, path: [], parent: ctx }).then((result) => isValid(result) ? {
      value: result.value
    } : {
      issues: ctx.common.issues
    });
  }
  async parseAsync(data, params) {
    const result = await this.safeParseAsync(data, params);
    if (result.success)
      return result.data;
    throw result.error;
  }
  async safeParseAsync(data, params) {
    const ctx = {
      common: {
        issues: [],
        contextualErrorMap: params?.errorMap,
        async: true
      },
      path: params?.path || [],
      schemaErrorMap: this._def.errorMap,
      parent: null,
      data,
      parsedType: getParsedType(data)
    };
    const maybeAsyncResult = this._parse({ data, path: ctx.path, parent: ctx });
    const result = await (isAsync(maybeAsyncResult) ? maybeAsyncResult : Promise.resolve(maybeAsyncResult));
    return handleResult(ctx, result);
  }
  refine(check, message) {
    const getIssueProperties = (val) => {
      if (typeof message === "string" || typeof message === "undefined") {
        return { message };
      } else if (typeof message === "function") {
        return message(val);
      } else {
        return message;
      }
    };
    return this._refinement((val, ctx) => {
      const result = check(val);
      const setError = () => ctx.addIssue({
        code: ZodIssueCode.custom,
        ...getIssueProperties(val)
      });
      if (typeof Promise !== "undefined" && result instanceof Promise) {
        return result.then((data) => {
          if (!data) {
            setError();
            return false;
          } else {
            return true;
          }
        });
      }
      if (!result) {
        setError();
        return false;
      } else {
        return true;
      }
    });
  }
  refinement(check, refinementData) {
    return this._refinement((val, ctx) => {
      if (!check(val)) {
        ctx.addIssue(typeof refinementData === "function" ? refinementData(val, ctx) : refinementData);
        return false;
      } else {
        return true;
      }
    });
  }
  _refinement(refinement) {
    return new ZodEffects({
      schema: this,
      typeName: ZodFirstPartyTypeKind.ZodEffects,
      effect: { type: "refinement", refinement }
    });
  }
  superRefine(refinement) {
    return this._refinement(refinement);
  }
  constructor(def) {
    this.spa = this.safeParseAsync;
    this._def = def;
    this.parse = this.parse.bind(this);
    this.safeParse = this.safeParse.bind(this);
    this.parseAsync = this.parseAsync.bind(this);
    this.safeParseAsync = this.safeParseAsync.bind(this);
    this.spa = this.spa.bind(this);
    this.refine = this.refine.bind(this);
    this.refinement = this.refinement.bind(this);
    this.superRefine = this.superRefine.bind(this);
    this.optional = this.optional.bind(this);
    this.nullable = this.nullable.bind(this);
    this.nullish = this.nullish.bind(this);
    this.array = this.array.bind(this);
    this.promise = this.promise.bind(this);
    this.or = this.or.bind(this);
    this.and = this.and.bind(this);
    this.transform = this.transform.bind(this);
    this.brand = this.brand.bind(this);
    this.default = this.default.bind(this);
    this.catch = this.catch.bind(this);
    this.describe = this.describe.bind(this);
    this.pipe = this.pipe.bind(this);
    this.readonly = this.readonly.bind(this);
    this.isNullable = this.isNullable.bind(this);
    this.isOptional = this.isOptional.bind(this);
    this["~standard"] = {
      version: 1,
      vendor: "zod",
      validate: (data) => this["~validate"](data)
    };
  }
  optional() {
    return ZodOptional.create(this, this._def);
  }
  nullable() {
    return ZodNullable.create(this, this._def);
  }
  nullish() {
    return this.nullable().optional();
  }
  array() {
    return ZodArray.create(this);
  }
  promise() {
    return ZodPromise.create(this, this._def);
  }
  or(option) {
    return ZodUnion.create([this, option], this._def);
  }
  and(incoming) {
    return ZodIntersection.create(this, incoming, this._def);
  }
  transform(transform) {
    return new ZodEffects({
      ...processCreateParams(this._def),
      schema: this,
      typeName: ZodFirstPartyTypeKind.ZodEffects,
      effect: { type: "transform", transform }
    });
  }
  default(def) {
    const defaultValueFunc = typeof def === "function" ? def : () => def;
    return new ZodDefault({
      ...processCreateParams(this._def),
      innerType: this,
      defaultValue: defaultValueFunc,
      typeName: ZodFirstPartyTypeKind.ZodDefault
    });
  }
  brand() {
    return new ZodBranded({
      typeName: ZodFirstPartyTypeKind.ZodBranded,
      type: this,
      ...processCreateParams(this._def)
    });
  }
  catch(def) {
    const catchValueFunc = typeof def === "function" ? def : () => def;
    return new ZodCatch({
      ...processCreateParams(this._def),
      innerType: this,
      catchValue: catchValueFunc,
      typeName: ZodFirstPartyTypeKind.ZodCatch
    });
  }
  describe(description) {
    const This = this.constructor;
    return new This({
      ...this._def,
      description
    });
  }
  pipe(target) {
    return ZodPipeline.create(this, target);
  }
  readonly() {
    return ZodReadonly.create(this);
  }
  isOptional() {
    return this.safeParse(void 0).success;
  }
  isNullable() {
    return this.safeParse(null).success;
  }
};
var cuidRegex = /^c[^\s-]{8,}$/i;
var cuid2Regex = /^[0-9a-z]+$/;
var ulidRegex = /^[0-9A-HJKMNP-TV-Z]{26}$/i;
var uuidRegex = /^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/i;
var nanoidRegex = /^[a-z0-9_-]{21}$/i;
var jwtRegex = /^[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]*$/;
var durationRegex = /^[-+]?P(?!$)(?:(?:[-+]?\d+Y)|(?:[-+]?\d+[.,]\d+Y$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:(?:[-+]?\d+W)|(?:[-+]?\d+[.,]\d+W$))?(?:(?:[-+]?\d+D)|(?:[-+]?\d+[.,]\d+D$))?(?:T(?=[\d+-])(?:(?:[-+]?\d+H)|(?:[-+]?\d+[.,]\d+H$))?(?:(?:[-+]?\d+M)|(?:[-+]?\d+[.,]\d+M$))?(?:[-+]?\d+(?:[.,]\d+)?S)?)??$/;
var emailRegex = /^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-\.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9\-]*\.)+[A-Z]{2,}$/i;
var _emojiRegex = `^(\\p{Extended_Pictographic}|\\p{Emoji_Component})+$`;
var emojiRegex;
var ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
var ipv4CidrRegex = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/(3[0-2]|[12]?[0-9])$/;
var ipv6Regex = /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))$/;
var ipv6CidrRegex = /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
var base64Regex = /^([0-9a-zA-Z+/]{4})*(([0-9a-zA-Z+/]{2}==)|([0-9a-zA-Z+/]{3}=))?$/;
var base64urlRegex = /^([0-9a-zA-Z-_]{4})*(([0-9a-zA-Z-_]{2}(==)?)|([0-9a-zA-Z-_]{3}(=)?))?$/;
var dateRegexSource = `((\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-((0[13578]|1[02])-(0[1-9]|[12]\\d|3[01])|(0[469]|11)-(0[1-9]|[12]\\d|30)|(02)-(0[1-9]|1\\d|2[0-8])))`;
var dateRegex = new RegExp(`^${dateRegexSource}$`);
function timeRegexSource(args) {
  let secondsRegexSource = `[0-5]\\d`;
  if (args.precision) {
    secondsRegexSource = `${secondsRegexSource}\\.\\d{${args.precision}}`;
  } else if (args.precision == null) {
    secondsRegexSource = `${secondsRegexSource}(\\.\\d+)?`;
  }
  const secondsQuantifier = args.precision ? "+" : "?";
  return `([01]\\d|2[0-3]):[0-5]\\d(:${secondsRegexSource})${secondsQuantifier}`;
}
function timeRegex(args) {
  return new RegExp(`^${timeRegexSource(args)}$`);
}
function datetimeRegex(args) {
  let regex = `${dateRegexSource}T${timeRegexSource(args)}`;
  const opts = [];
  opts.push(args.local ? `Z?` : `Z`);
  if (args.offset)
    opts.push(`([+-]\\d{2}:?\\d{2})`);
  regex = `${regex}(${opts.join("|")})`;
  return new RegExp(`^${regex}$`);
}
function isValidIP(ip, version) {
  if ((version === "v4" || !version) && ipv4Regex.test(ip)) {
    return true;
  }
  if ((version === "v6" || !version) && ipv6Regex.test(ip)) {
    return true;
  }
  return false;
}
function isValidJWT(jwt, alg) {
  if (!jwtRegex.test(jwt))
    return false;
  try {
    const [header] = jwt.split(".");
    if (!header)
      return false;
    const base64 = header.replace(/-/g, "+").replace(/_/g, "/").padEnd(header.length + (4 - header.length % 4) % 4, "=");
    const decoded = JSON.parse(atob(base64));
    if (typeof decoded !== "object" || decoded === null)
      return false;
    if ("typ" in decoded && decoded?.typ !== "JWT")
      return false;
    if (!decoded.alg)
      return false;
    if (alg && decoded.alg !== alg)
      return false;
    return true;
  } catch {
    return false;
  }
}
function isValidCidr(ip, version) {
  if ((version === "v4" || !version) && ipv4CidrRegex.test(ip)) {
    return true;
  }
  if ((version === "v6" || !version) && ipv6CidrRegex.test(ip)) {
    return true;
  }
  return false;
}
var ZodString = class _ZodString extends ZodType {
  _parse(input) {
    if (this._def.coerce) {
      input.data = String(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.string) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.string,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    const status = new ParseStatus();
    let ctx = void 0;
    for (const check of this._def.checks) {
      if (check.kind === "min") {
        if (input.data.length < check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            minimum: check.value,
            type: "string",
            inclusive: true,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        if (input.data.length > check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            maximum: check.value,
            type: "string",
            inclusive: true,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "length") {
        const tooBig = input.data.length > check.value;
        const tooSmall = input.data.length < check.value;
        if (tooBig || tooSmall) {
          ctx = this._getOrReturnCtx(input, ctx);
          if (tooBig) {
            addIssueToContext(ctx, {
              code: ZodIssueCode.too_big,
              maximum: check.value,
              type: "string",
              inclusive: true,
              exact: true,
              message: check.message
            });
          } else if (tooSmall) {
            addIssueToContext(ctx, {
              code: ZodIssueCode.too_small,
              minimum: check.value,
              type: "string",
              inclusive: true,
              exact: true,
              message: check.message
            });
          }
          status.dirty();
        }
      } else if (check.kind === "email") {
        if (!emailRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "email",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "emoji") {
        if (!emojiRegex) {
          emojiRegex = new RegExp(_emojiRegex, "u");
        }
        if (!emojiRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "emoji",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "uuid") {
        if (!uuidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "uuid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "nanoid") {
        if (!nanoidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "nanoid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "cuid") {
        if (!cuidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "cuid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "cuid2") {
        if (!cuid2Regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "cuid2",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "ulid") {
        if (!ulidRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "ulid",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "url") {
        try {
          new URL(input.data);
        } catch {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "url",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "regex") {
        check.regex.lastIndex = 0;
        const testResult = check.regex.test(input.data);
        if (!testResult) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "regex",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "trim") {
        input.data = input.data.trim();
      } else if (check.kind === "includes") {
        if (!input.data.includes(check.value, check.position)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: { includes: check.value, position: check.position },
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "toLowerCase") {
        input.data = input.data.toLowerCase();
      } else if (check.kind === "toUpperCase") {
        input.data = input.data.toUpperCase();
      } else if (check.kind === "startsWith") {
        if (!input.data.startsWith(check.value)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: { startsWith: check.value },
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "endsWith") {
        if (!input.data.endsWith(check.value)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: { endsWith: check.value },
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "datetime") {
        const regex = datetimeRegex(check);
        if (!regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: "datetime",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "date") {
        const regex = dateRegex;
        if (!regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: "date",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "time") {
        const regex = timeRegex(check);
        if (!regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_string,
            validation: "time",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "duration") {
        if (!durationRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "duration",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "ip") {
        if (!isValidIP(input.data, check.version)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "ip",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "jwt") {
        if (!isValidJWT(input.data, check.alg)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "jwt",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "cidr") {
        if (!isValidCidr(input.data, check.version)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "cidr",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "base64") {
        if (!base64Regex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "base64",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "base64url") {
        if (!base64urlRegex.test(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            validation: "base64url",
            code: ZodIssueCode.invalid_string,
            message: check.message
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return { status: status.value, value: input.data };
  }
  _regex(regex, validation, message) {
    return this.refinement((data) => regex.test(data), {
      validation,
      code: ZodIssueCode.invalid_string,
      ...errorUtil.errToObj(message)
    });
  }
  _addCheck(check) {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  email(message) {
    return this._addCheck({ kind: "email", ...errorUtil.errToObj(message) });
  }
  url(message) {
    return this._addCheck({ kind: "url", ...errorUtil.errToObj(message) });
  }
  emoji(message) {
    return this._addCheck({ kind: "emoji", ...errorUtil.errToObj(message) });
  }
  uuid(message) {
    return this._addCheck({ kind: "uuid", ...errorUtil.errToObj(message) });
  }
  nanoid(message) {
    return this._addCheck({ kind: "nanoid", ...errorUtil.errToObj(message) });
  }
  cuid(message) {
    return this._addCheck({ kind: "cuid", ...errorUtil.errToObj(message) });
  }
  cuid2(message) {
    return this._addCheck({ kind: "cuid2", ...errorUtil.errToObj(message) });
  }
  ulid(message) {
    return this._addCheck({ kind: "ulid", ...errorUtil.errToObj(message) });
  }
  base64(message) {
    return this._addCheck({ kind: "base64", ...errorUtil.errToObj(message) });
  }
  base64url(message) {
    return this._addCheck({
      kind: "base64url",
      ...errorUtil.errToObj(message)
    });
  }
  jwt(options) {
    return this._addCheck({ kind: "jwt", ...errorUtil.errToObj(options) });
  }
  ip(options) {
    return this._addCheck({ kind: "ip", ...errorUtil.errToObj(options) });
  }
  cidr(options) {
    return this._addCheck({ kind: "cidr", ...errorUtil.errToObj(options) });
  }
  datetime(options) {
    if (typeof options === "string") {
      return this._addCheck({
        kind: "datetime",
        precision: null,
        offset: false,
        local: false,
        message: options
      });
    }
    return this._addCheck({
      kind: "datetime",
      precision: typeof options?.precision === "undefined" ? null : options?.precision,
      offset: options?.offset ?? false,
      local: options?.local ?? false,
      ...errorUtil.errToObj(options?.message)
    });
  }
  date(message) {
    return this._addCheck({ kind: "date", message });
  }
  time(options) {
    if (typeof options === "string") {
      return this._addCheck({
        kind: "time",
        precision: null,
        message: options
      });
    }
    return this._addCheck({
      kind: "time",
      precision: typeof options?.precision === "undefined" ? null : options?.precision,
      ...errorUtil.errToObj(options?.message)
    });
  }
  duration(message) {
    return this._addCheck({ kind: "duration", ...errorUtil.errToObj(message) });
  }
  regex(regex, message) {
    return this._addCheck({
      kind: "regex",
      regex,
      ...errorUtil.errToObj(message)
    });
  }
  includes(value, options) {
    return this._addCheck({
      kind: "includes",
      value,
      position: options?.position,
      ...errorUtil.errToObj(options?.message)
    });
  }
  startsWith(value, message) {
    return this._addCheck({
      kind: "startsWith",
      value,
      ...errorUtil.errToObj(message)
    });
  }
  endsWith(value, message) {
    return this._addCheck({
      kind: "endsWith",
      value,
      ...errorUtil.errToObj(message)
    });
  }
  min(minLength, message) {
    return this._addCheck({
      kind: "min",
      value: minLength,
      ...errorUtil.errToObj(message)
    });
  }
  max(maxLength, message) {
    return this._addCheck({
      kind: "max",
      value: maxLength,
      ...errorUtil.errToObj(message)
    });
  }
  length(len, message) {
    return this._addCheck({
      kind: "length",
      value: len,
      ...errorUtil.errToObj(message)
    });
  }
  /**
   * Equivalent to `.min(1)`
   */
  nonempty(message) {
    return this.min(1, errorUtil.errToObj(message));
  }
  trim() {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "trim" }]
    });
  }
  toLowerCase() {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "toLowerCase" }]
    });
  }
  toUpperCase() {
    return new _ZodString({
      ...this._def,
      checks: [...this._def.checks, { kind: "toUpperCase" }]
    });
  }
  get isDatetime() {
    return !!this._def.checks.find((ch) => ch.kind === "datetime");
  }
  get isDate() {
    return !!this._def.checks.find((ch) => ch.kind === "date");
  }
  get isTime() {
    return !!this._def.checks.find((ch) => ch.kind === "time");
  }
  get isDuration() {
    return !!this._def.checks.find((ch) => ch.kind === "duration");
  }
  get isEmail() {
    return !!this._def.checks.find((ch) => ch.kind === "email");
  }
  get isURL() {
    return !!this._def.checks.find((ch) => ch.kind === "url");
  }
  get isEmoji() {
    return !!this._def.checks.find((ch) => ch.kind === "emoji");
  }
  get isUUID() {
    return !!this._def.checks.find((ch) => ch.kind === "uuid");
  }
  get isNANOID() {
    return !!this._def.checks.find((ch) => ch.kind === "nanoid");
  }
  get isCUID() {
    return !!this._def.checks.find((ch) => ch.kind === "cuid");
  }
  get isCUID2() {
    return !!this._def.checks.find((ch) => ch.kind === "cuid2");
  }
  get isULID() {
    return !!this._def.checks.find((ch) => ch.kind === "ulid");
  }
  get isIP() {
    return !!this._def.checks.find((ch) => ch.kind === "ip");
  }
  get isCIDR() {
    return !!this._def.checks.find((ch) => ch.kind === "cidr");
  }
  get isBase64() {
    return !!this._def.checks.find((ch) => ch.kind === "base64");
  }
  get isBase64url() {
    return !!this._def.checks.find((ch) => ch.kind === "base64url");
  }
  get minLength() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min;
  }
  get maxLength() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max;
  }
};
ZodString.create = (params) => {
  return new ZodString({
    checks: [],
    typeName: ZodFirstPartyTypeKind.ZodString,
    coerce: params?.coerce ?? false,
    ...processCreateParams(params)
  });
};
function floatSafeRemainder(val, step) {
  const valDecCount = (val.toString().split(".")[1] || "").length;
  const stepDecCount = (step.toString().split(".")[1] || "").length;
  const decCount = valDecCount > stepDecCount ? valDecCount : stepDecCount;
  const valInt = Number.parseInt(val.toFixed(decCount).replace(".", ""));
  const stepInt = Number.parseInt(step.toFixed(decCount).replace(".", ""));
  return valInt % stepInt / 10 ** decCount;
}
var ZodNumber = class _ZodNumber extends ZodType {
  constructor() {
    super(...arguments);
    this.min = this.gte;
    this.max = this.lte;
    this.step = this.multipleOf;
  }
  _parse(input) {
    if (this._def.coerce) {
      input.data = Number(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.number) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.number,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    let ctx = void 0;
    const status = new ParseStatus();
    for (const check of this._def.checks) {
      if (check.kind === "int") {
        if (!util.isInteger(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.invalid_type,
            expected: "integer",
            received: "float",
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "min") {
        const tooSmall = check.inclusive ? input.data < check.value : input.data <= check.value;
        if (tooSmall) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            minimum: check.value,
            type: "number",
            inclusive: check.inclusive,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        const tooBig = check.inclusive ? input.data > check.value : input.data >= check.value;
        if (tooBig) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            maximum: check.value,
            type: "number",
            inclusive: check.inclusive,
            exact: false,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "multipleOf") {
        if (floatSafeRemainder(input.data, check.value) !== 0) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.not_multiple_of,
            multipleOf: check.value,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "finite") {
        if (!Number.isFinite(input.data)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.not_finite,
            message: check.message
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return { status: status.value, value: input.data };
  }
  gte(value, message) {
    return this.setLimit("min", value, true, errorUtil.toString(message));
  }
  gt(value, message) {
    return this.setLimit("min", value, false, errorUtil.toString(message));
  }
  lte(value, message) {
    return this.setLimit("max", value, true, errorUtil.toString(message));
  }
  lt(value, message) {
    return this.setLimit("max", value, false, errorUtil.toString(message));
  }
  setLimit(kind, value, inclusive, message) {
    return new _ZodNumber({
      ...this._def,
      checks: [
        ...this._def.checks,
        {
          kind,
          value,
          inclusive,
          message: errorUtil.toString(message)
        }
      ]
    });
  }
  _addCheck(check) {
    return new _ZodNumber({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  int(message) {
    return this._addCheck({
      kind: "int",
      message: errorUtil.toString(message)
    });
  }
  positive(message) {
    return this._addCheck({
      kind: "min",
      value: 0,
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  negative(message) {
    return this._addCheck({
      kind: "max",
      value: 0,
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  nonpositive(message) {
    return this._addCheck({
      kind: "max",
      value: 0,
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  nonnegative(message) {
    return this._addCheck({
      kind: "min",
      value: 0,
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  multipleOf(value, message) {
    return this._addCheck({
      kind: "multipleOf",
      value,
      message: errorUtil.toString(message)
    });
  }
  finite(message) {
    return this._addCheck({
      kind: "finite",
      message: errorUtil.toString(message)
    });
  }
  safe(message) {
    return this._addCheck({
      kind: "min",
      inclusive: true,
      value: Number.MIN_SAFE_INTEGER,
      message: errorUtil.toString(message)
    })._addCheck({
      kind: "max",
      inclusive: true,
      value: Number.MAX_SAFE_INTEGER,
      message: errorUtil.toString(message)
    });
  }
  get minValue() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min;
  }
  get maxValue() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max;
  }
  get isInt() {
    return !!this._def.checks.find((ch) => ch.kind === "int" || ch.kind === "multipleOf" && util.isInteger(ch.value));
  }
  get isFinite() {
    let max = null;
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "finite" || ch.kind === "int" || ch.kind === "multipleOf") {
        return true;
      } else if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      } else if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return Number.isFinite(min) && Number.isFinite(max);
  }
};
ZodNumber.create = (params) => {
  return new ZodNumber({
    checks: [],
    typeName: ZodFirstPartyTypeKind.ZodNumber,
    coerce: params?.coerce || false,
    ...processCreateParams(params)
  });
};
var ZodBigInt = class _ZodBigInt extends ZodType {
  constructor() {
    super(...arguments);
    this.min = this.gte;
    this.max = this.lte;
  }
  _parse(input) {
    if (this._def.coerce) {
      try {
        input.data = BigInt(input.data);
      } catch {
        return this._getInvalidInput(input);
      }
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.bigint) {
      return this._getInvalidInput(input);
    }
    let ctx = void 0;
    const status = new ParseStatus();
    for (const check of this._def.checks) {
      if (check.kind === "min") {
        const tooSmall = check.inclusive ? input.data < check.value : input.data <= check.value;
        if (tooSmall) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            type: "bigint",
            minimum: check.value,
            inclusive: check.inclusive,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        const tooBig = check.inclusive ? input.data > check.value : input.data >= check.value;
        if (tooBig) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            type: "bigint",
            maximum: check.value,
            inclusive: check.inclusive,
            message: check.message
          });
          status.dirty();
        }
      } else if (check.kind === "multipleOf") {
        if (input.data % check.value !== BigInt(0)) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.not_multiple_of,
            multipleOf: check.value,
            message: check.message
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return { status: status.value, value: input.data };
  }
  _getInvalidInput(input) {
    const ctx = this._getOrReturnCtx(input);
    addIssueToContext(ctx, {
      code: ZodIssueCode.invalid_type,
      expected: ZodParsedType.bigint,
      received: ctx.parsedType
    });
    return INVALID;
  }
  gte(value, message) {
    return this.setLimit("min", value, true, errorUtil.toString(message));
  }
  gt(value, message) {
    return this.setLimit("min", value, false, errorUtil.toString(message));
  }
  lte(value, message) {
    return this.setLimit("max", value, true, errorUtil.toString(message));
  }
  lt(value, message) {
    return this.setLimit("max", value, false, errorUtil.toString(message));
  }
  setLimit(kind, value, inclusive, message) {
    return new _ZodBigInt({
      ...this._def,
      checks: [
        ...this._def.checks,
        {
          kind,
          value,
          inclusive,
          message: errorUtil.toString(message)
        }
      ]
    });
  }
  _addCheck(check) {
    return new _ZodBigInt({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  positive(message) {
    return this._addCheck({
      kind: "min",
      value: BigInt(0),
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  negative(message) {
    return this._addCheck({
      kind: "max",
      value: BigInt(0),
      inclusive: false,
      message: errorUtil.toString(message)
    });
  }
  nonpositive(message) {
    return this._addCheck({
      kind: "max",
      value: BigInt(0),
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  nonnegative(message) {
    return this._addCheck({
      kind: "min",
      value: BigInt(0),
      inclusive: true,
      message: errorUtil.toString(message)
    });
  }
  multipleOf(value, message) {
    return this._addCheck({
      kind: "multipleOf",
      value,
      message: errorUtil.toString(message)
    });
  }
  get minValue() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min;
  }
  get maxValue() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max;
  }
};
ZodBigInt.create = (params) => {
  return new ZodBigInt({
    checks: [],
    typeName: ZodFirstPartyTypeKind.ZodBigInt,
    coerce: params?.coerce ?? false,
    ...processCreateParams(params)
  });
};
var ZodBoolean = class extends ZodType {
  _parse(input) {
    if (this._def.coerce) {
      input.data = Boolean(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.boolean) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.boolean,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodBoolean.create = (params) => {
  return new ZodBoolean({
    typeName: ZodFirstPartyTypeKind.ZodBoolean,
    coerce: params?.coerce || false,
    ...processCreateParams(params)
  });
};
var ZodDate = class _ZodDate extends ZodType {
  _parse(input) {
    if (this._def.coerce) {
      input.data = new Date(input.data);
    }
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.date) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.date,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    if (Number.isNaN(input.data.getTime())) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_date
      });
      return INVALID;
    }
    const status = new ParseStatus();
    let ctx = void 0;
    for (const check of this._def.checks) {
      if (check.kind === "min") {
        if (input.data.getTime() < check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_small,
            message: check.message,
            inclusive: true,
            exact: false,
            minimum: check.value,
            type: "date"
          });
          status.dirty();
        }
      } else if (check.kind === "max") {
        if (input.data.getTime() > check.value) {
          ctx = this._getOrReturnCtx(input, ctx);
          addIssueToContext(ctx, {
            code: ZodIssueCode.too_big,
            message: check.message,
            inclusive: true,
            exact: false,
            maximum: check.value,
            type: "date"
          });
          status.dirty();
        }
      } else {
        util.assertNever(check);
      }
    }
    return {
      status: status.value,
      value: new Date(input.data.getTime())
    };
  }
  _addCheck(check) {
    return new _ZodDate({
      ...this._def,
      checks: [...this._def.checks, check]
    });
  }
  min(minDate, message) {
    return this._addCheck({
      kind: "min",
      value: minDate.getTime(),
      message: errorUtil.toString(message)
    });
  }
  max(maxDate, message) {
    return this._addCheck({
      kind: "max",
      value: maxDate.getTime(),
      message: errorUtil.toString(message)
    });
  }
  get minDate() {
    let min = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "min") {
        if (min === null || ch.value > min)
          min = ch.value;
      }
    }
    return min != null ? new Date(min) : null;
  }
  get maxDate() {
    let max = null;
    for (const ch of this._def.checks) {
      if (ch.kind === "max") {
        if (max === null || ch.value < max)
          max = ch.value;
      }
    }
    return max != null ? new Date(max) : null;
  }
};
ZodDate.create = (params) => {
  return new ZodDate({
    checks: [],
    coerce: params?.coerce || false,
    typeName: ZodFirstPartyTypeKind.ZodDate,
    ...processCreateParams(params)
  });
};
var ZodSymbol = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.symbol) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.symbol,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodSymbol.create = (params) => {
  return new ZodSymbol({
    typeName: ZodFirstPartyTypeKind.ZodSymbol,
    ...processCreateParams(params)
  });
};
var ZodUndefined = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.undefined) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.undefined,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodUndefined.create = (params) => {
  return new ZodUndefined({
    typeName: ZodFirstPartyTypeKind.ZodUndefined,
    ...processCreateParams(params)
  });
};
var ZodNull = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.null) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.null,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodNull.create = (params) => {
  return new ZodNull({
    typeName: ZodFirstPartyTypeKind.ZodNull,
    ...processCreateParams(params)
  });
};
var ZodAny = class extends ZodType {
  constructor() {
    super(...arguments);
    this._any = true;
  }
  _parse(input) {
    return OK(input.data);
  }
};
ZodAny.create = (params) => {
  return new ZodAny({
    typeName: ZodFirstPartyTypeKind.ZodAny,
    ...processCreateParams(params)
  });
};
var ZodUnknown = class extends ZodType {
  constructor() {
    super(...arguments);
    this._unknown = true;
  }
  _parse(input) {
    return OK(input.data);
  }
};
ZodUnknown.create = (params) => {
  return new ZodUnknown({
    typeName: ZodFirstPartyTypeKind.ZodUnknown,
    ...processCreateParams(params)
  });
};
var ZodNever = class extends ZodType {
  _parse(input) {
    const ctx = this._getOrReturnCtx(input);
    addIssueToContext(ctx, {
      code: ZodIssueCode.invalid_type,
      expected: ZodParsedType.never,
      received: ctx.parsedType
    });
    return INVALID;
  }
};
ZodNever.create = (params) => {
  return new ZodNever({
    typeName: ZodFirstPartyTypeKind.ZodNever,
    ...processCreateParams(params)
  });
};
var ZodVoid = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.undefined) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.void,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return OK(input.data);
  }
};
ZodVoid.create = (params) => {
  return new ZodVoid({
    typeName: ZodFirstPartyTypeKind.ZodVoid,
    ...processCreateParams(params)
  });
};
var ZodArray = class _ZodArray extends ZodType {
  _parse(input) {
    const { ctx, status } = this._processInputParams(input);
    const def = this._def;
    if (ctx.parsedType !== ZodParsedType.array) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.array,
        received: ctx.parsedType
      });
      return INVALID;
    }
    if (def.exactLength !== null) {
      const tooBig = ctx.data.length > def.exactLength.value;
      const tooSmall = ctx.data.length < def.exactLength.value;
      if (tooBig || tooSmall) {
        addIssueToContext(ctx, {
          code: tooBig ? ZodIssueCode.too_big : ZodIssueCode.too_small,
          minimum: tooSmall ? def.exactLength.value : void 0,
          maximum: tooBig ? def.exactLength.value : void 0,
          type: "array",
          inclusive: true,
          exact: true,
          message: def.exactLength.message
        });
        status.dirty();
      }
    }
    if (def.minLength !== null) {
      if (ctx.data.length < def.minLength.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_small,
          minimum: def.minLength.value,
          type: "array",
          inclusive: true,
          exact: false,
          message: def.minLength.message
        });
        status.dirty();
      }
    }
    if (def.maxLength !== null) {
      if (ctx.data.length > def.maxLength.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_big,
          maximum: def.maxLength.value,
          type: "array",
          inclusive: true,
          exact: false,
          message: def.maxLength.message
        });
        status.dirty();
      }
    }
    if (ctx.common.async) {
      return Promise.all([...ctx.data].map((item, i) => {
        return def.type._parseAsync(new ParseInputLazyPath(ctx, item, ctx.path, i));
      })).then((result2) => {
        return ParseStatus.mergeArray(status, result2);
      });
    }
    const result = [...ctx.data].map((item, i) => {
      return def.type._parseSync(new ParseInputLazyPath(ctx, item, ctx.path, i));
    });
    return ParseStatus.mergeArray(status, result);
  }
  get element() {
    return this._def.type;
  }
  min(minLength, message) {
    return new _ZodArray({
      ...this._def,
      minLength: { value: minLength, message: errorUtil.toString(message) }
    });
  }
  max(maxLength, message) {
    return new _ZodArray({
      ...this._def,
      maxLength: { value: maxLength, message: errorUtil.toString(message) }
    });
  }
  length(len, message) {
    return new _ZodArray({
      ...this._def,
      exactLength: { value: len, message: errorUtil.toString(message) }
    });
  }
  nonempty(message) {
    return this.min(1, message);
  }
};
ZodArray.create = (schema, params) => {
  return new ZodArray({
    type: schema,
    minLength: null,
    maxLength: null,
    exactLength: null,
    typeName: ZodFirstPartyTypeKind.ZodArray,
    ...processCreateParams(params)
  });
};
function deepPartialify(schema) {
  if (schema instanceof ZodObject) {
    const newShape = {};
    for (const key in schema.shape) {
      const fieldSchema = schema.shape[key];
      newShape[key] = ZodOptional.create(deepPartialify(fieldSchema));
    }
    return new ZodObject({
      ...schema._def,
      shape: () => newShape
    });
  } else if (schema instanceof ZodArray) {
    return new ZodArray({
      ...schema._def,
      type: deepPartialify(schema.element)
    });
  } else if (schema instanceof ZodOptional) {
    return ZodOptional.create(deepPartialify(schema.unwrap()));
  } else if (schema instanceof ZodNullable) {
    return ZodNullable.create(deepPartialify(schema.unwrap()));
  } else if (schema instanceof ZodTuple) {
    return ZodTuple.create(schema.items.map((item) => deepPartialify(item)));
  } else {
    return schema;
  }
}
var ZodObject = class _ZodObject extends ZodType {
  constructor() {
    super(...arguments);
    this._cached = null;
    this.nonstrict = this.passthrough;
    this.augment = this.extend;
  }
  _getCached() {
    if (this._cached !== null)
      return this._cached;
    const shape = this._def.shape();
    const keys = util.objectKeys(shape);
    this._cached = { shape, keys };
    return this._cached;
  }
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.object) {
      const ctx2 = this._getOrReturnCtx(input);
      addIssueToContext(ctx2, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx2.parsedType
      });
      return INVALID;
    }
    const { status, ctx } = this._processInputParams(input);
    const { shape, keys: shapeKeys } = this._getCached();
    const extraKeys = [];
    if (!(this._def.catchall instanceof ZodNever && this._def.unknownKeys === "strip")) {
      for (const key in ctx.data) {
        if (!shapeKeys.includes(key)) {
          extraKeys.push(key);
        }
      }
    }
    const pairs = [];
    for (const key of shapeKeys) {
      const keyValidator = shape[key];
      const value = ctx.data[key];
      pairs.push({
        key: { status: "valid", value: key },
        value: keyValidator._parse(new ParseInputLazyPath(ctx, value, ctx.path, key)),
        alwaysSet: key in ctx.data
      });
    }
    if (this._def.catchall instanceof ZodNever) {
      const unknownKeys = this._def.unknownKeys;
      if (unknownKeys === "passthrough") {
        for (const key of extraKeys) {
          pairs.push({
            key: { status: "valid", value: key },
            value: { status: "valid", value: ctx.data[key] }
          });
        }
      } else if (unknownKeys === "strict") {
        if (extraKeys.length > 0) {
          addIssueToContext(ctx, {
            code: ZodIssueCode.unrecognized_keys,
            keys: extraKeys
          });
          status.dirty();
        }
      } else if (unknownKeys === "strip") {
      } else {
        throw new Error(`Internal ZodObject error: invalid unknownKeys value.`);
      }
    } else {
      const catchall = this._def.catchall;
      for (const key of extraKeys) {
        const value = ctx.data[key];
        pairs.push({
          key: { status: "valid", value: key },
          value: catchall._parse(
            new ParseInputLazyPath(ctx, value, ctx.path, key)
            //, ctx.child(key), value, getParsedType(value)
          ),
          alwaysSet: key in ctx.data
        });
      }
    }
    if (ctx.common.async) {
      return Promise.resolve().then(async () => {
        const syncPairs = [];
        for (const pair of pairs) {
          const key = await pair.key;
          const value = await pair.value;
          syncPairs.push({
            key,
            value,
            alwaysSet: pair.alwaysSet
          });
        }
        return syncPairs;
      }).then((syncPairs) => {
        return ParseStatus.mergeObjectSync(status, syncPairs);
      });
    } else {
      return ParseStatus.mergeObjectSync(status, pairs);
    }
  }
  get shape() {
    return this._def.shape();
  }
  strict(message) {
    errorUtil.errToObj;
    return new _ZodObject({
      ...this._def,
      unknownKeys: "strict",
      ...message !== void 0 ? {
        errorMap: (issue, ctx) => {
          const defaultError = this._def.errorMap?.(issue, ctx).message ?? ctx.defaultError;
          if (issue.code === "unrecognized_keys")
            return {
              message: errorUtil.errToObj(message).message ?? defaultError
            };
          return {
            message: defaultError
          };
        }
      } : {}
    });
  }
  strip() {
    return new _ZodObject({
      ...this._def,
      unknownKeys: "strip"
    });
  }
  passthrough() {
    return new _ZodObject({
      ...this._def,
      unknownKeys: "passthrough"
    });
  }
  // const AugmentFactory =
  //   <Def extends ZodObjectDef>(def: Def) =>
  //   <Augmentation extends ZodRawShape>(
  //     augmentation: Augmentation
  //   ): ZodObject<
  //     extendShape<ReturnType<Def["shape"]>, Augmentation>,
  //     Def["unknownKeys"],
  //     Def["catchall"]
  //   > => {
  //     return new ZodObject({
  //       ...def,
  //       shape: () => ({
  //         ...def.shape(),
  //         ...augmentation,
  //       }),
  //     }) as any;
  //   };
  extend(augmentation) {
    return new _ZodObject({
      ...this._def,
      shape: () => ({
        ...this._def.shape(),
        ...augmentation
      })
    });
  }
  /**
   * Prior to zod@1.0.12 there was a bug in the
   * inferred type of merged objects. Please
   * upgrade if you are experiencing issues.
   */
  merge(merging) {
    const merged = new _ZodObject({
      unknownKeys: merging._def.unknownKeys,
      catchall: merging._def.catchall,
      shape: () => ({
        ...this._def.shape(),
        ...merging._def.shape()
      }),
      typeName: ZodFirstPartyTypeKind.ZodObject
    });
    return merged;
  }
  // merge<
  //   Incoming extends AnyZodObject,
  //   Augmentation extends Incoming["shape"],
  //   NewOutput extends {
  //     [k in keyof Augmentation | keyof Output]: k extends keyof Augmentation
  //       ? Augmentation[k]["_output"]
  //       : k extends keyof Output
  //       ? Output[k]
  //       : never;
  //   },
  //   NewInput extends {
  //     [k in keyof Augmentation | keyof Input]: k extends keyof Augmentation
  //       ? Augmentation[k]["_input"]
  //       : k extends keyof Input
  //       ? Input[k]
  //       : never;
  //   }
  // >(
  //   merging: Incoming
  // ): ZodObject<
  //   extendShape<T, ReturnType<Incoming["_def"]["shape"]>>,
  //   Incoming["_def"]["unknownKeys"],
  //   Incoming["_def"]["catchall"],
  //   NewOutput,
  //   NewInput
  // > {
  //   const merged: any = new ZodObject({
  //     unknownKeys: merging._def.unknownKeys,
  //     catchall: merging._def.catchall,
  //     shape: () =>
  //       objectUtil.mergeShapes(this._def.shape(), merging._def.shape()),
  //     typeName: ZodFirstPartyTypeKind.ZodObject,
  //   }) as any;
  //   return merged;
  // }
  setKey(key, schema) {
    return this.augment({ [key]: schema });
  }
  // merge<Incoming extends AnyZodObject>(
  //   merging: Incoming
  // ): //ZodObject<T & Incoming["_shape"], UnknownKeys, Catchall> = (merging) => {
  // ZodObject<
  //   extendShape<T, ReturnType<Incoming["_def"]["shape"]>>,
  //   Incoming["_def"]["unknownKeys"],
  //   Incoming["_def"]["catchall"]
  // > {
  //   // const mergedShape = objectUtil.mergeShapes(
  //   //   this._def.shape(),
  //   //   merging._def.shape()
  //   // );
  //   const merged: any = new ZodObject({
  //     unknownKeys: merging._def.unknownKeys,
  //     catchall: merging._def.catchall,
  //     shape: () =>
  //       objectUtil.mergeShapes(this._def.shape(), merging._def.shape()),
  //     typeName: ZodFirstPartyTypeKind.ZodObject,
  //   }) as any;
  //   return merged;
  // }
  catchall(index) {
    return new _ZodObject({
      ...this._def,
      catchall: index
    });
  }
  pick(mask) {
    const shape = {};
    for (const key of util.objectKeys(mask)) {
      if (mask[key] && this.shape[key]) {
        shape[key] = this.shape[key];
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => shape
    });
  }
  omit(mask) {
    const shape = {};
    for (const key of util.objectKeys(this.shape)) {
      if (!mask[key]) {
        shape[key] = this.shape[key];
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => shape
    });
  }
  /**
   * @deprecated
   */
  deepPartial() {
    return deepPartialify(this);
  }
  partial(mask) {
    const newShape = {};
    for (const key of util.objectKeys(this.shape)) {
      const fieldSchema = this.shape[key];
      if (mask && !mask[key]) {
        newShape[key] = fieldSchema;
      } else {
        newShape[key] = fieldSchema.optional();
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => newShape
    });
  }
  required(mask) {
    const newShape = {};
    for (const key of util.objectKeys(this.shape)) {
      if (mask && !mask[key]) {
        newShape[key] = this.shape[key];
      } else {
        const fieldSchema = this.shape[key];
        let newField = fieldSchema;
        while (newField instanceof ZodOptional) {
          newField = newField._def.innerType;
        }
        newShape[key] = newField;
      }
    }
    return new _ZodObject({
      ...this._def,
      shape: () => newShape
    });
  }
  keyof() {
    return createZodEnum(util.objectKeys(this.shape));
  }
};
ZodObject.create = (shape, params) => {
  return new ZodObject({
    shape: () => shape,
    unknownKeys: "strip",
    catchall: ZodNever.create(),
    typeName: ZodFirstPartyTypeKind.ZodObject,
    ...processCreateParams(params)
  });
};
ZodObject.strictCreate = (shape, params) => {
  return new ZodObject({
    shape: () => shape,
    unknownKeys: "strict",
    catchall: ZodNever.create(),
    typeName: ZodFirstPartyTypeKind.ZodObject,
    ...processCreateParams(params)
  });
};
ZodObject.lazycreate = (shape, params) => {
  return new ZodObject({
    shape,
    unknownKeys: "strip",
    catchall: ZodNever.create(),
    typeName: ZodFirstPartyTypeKind.ZodObject,
    ...processCreateParams(params)
  });
};
var ZodUnion = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const options = this._def.options;
    function handleResults(results) {
      for (const result of results) {
        if (result.result.status === "valid") {
          return result.result;
        }
      }
      for (const result of results) {
        if (result.result.status === "dirty") {
          ctx.common.issues.push(...result.ctx.common.issues);
          return result.result;
        }
      }
      const unionErrors = results.map((result) => new ZodError(result.ctx.common.issues));
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union,
        unionErrors
      });
      return INVALID;
    }
    if (ctx.common.async) {
      return Promise.all(options.map(async (option) => {
        const childCtx = {
          ...ctx,
          common: {
            ...ctx.common,
            issues: []
          },
          parent: null
        };
        return {
          result: await option._parseAsync({
            data: ctx.data,
            path: ctx.path,
            parent: childCtx
          }),
          ctx: childCtx
        };
      })).then(handleResults);
    } else {
      let dirty = void 0;
      const issues = [];
      for (const option of options) {
        const childCtx = {
          ...ctx,
          common: {
            ...ctx.common,
            issues: []
          },
          parent: null
        };
        const result = option._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: childCtx
        });
        if (result.status === "valid") {
          return result;
        } else if (result.status === "dirty" && !dirty) {
          dirty = { result, ctx: childCtx };
        }
        if (childCtx.common.issues.length) {
          issues.push(childCtx.common.issues);
        }
      }
      if (dirty) {
        ctx.common.issues.push(...dirty.ctx.common.issues);
        return dirty.result;
      }
      const unionErrors = issues.map((issues2) => new ZodError(issues2));
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union,
        unionErrors
      });
      return INVALID;
    }
  }
  get options() {
    return this._def.options;
  }
};
ZodUnion.create = (types, params) => {
  return new ZodUnion({
    options: types,
    typeName: ZodFirstPartyTypeKind.ZodUnion,
    ...processCreateParams(params)
  });
};
var getDiscriminator = (type) => {
  if (type instanceof ZodLazy) {
    return getDiscriminator(type.schema);
  } else if (type instanceof ZodEffects) {
    return getDiscriminator(type.innerType());
  } else if (type instanceof ZodLiteral) {
    return [type.value];
  } else if (type instanceof ZodEnum) {
    return type.options;
  } else if (type instanceof ZodNativeEnum) {
    return util.objectValues(type.enum);
  } else if (type instanceof ZodDefault) {
    return getDiscriminator(type._def.innerType);
  } else if (type instanceof ZodUndefined) {
    return [void 0];
  } else if (type instanceof ZodNull) {
    return [null];
  } else if (type instanceof ZodOptional) {
    return [void 0, ...getDiscriminator(type.unwrap())];
  } else if (type instanceof ZodNullable) {
    return [null, ...getDiscriminator(type.unwrap())];
  } else if (type instanceof ZodBranded) {
    return getDiscriminator(type.unwrap());
  } else if (type instanceof ZodReadonly) {
    return getDiscriminator(type.unwrap());
  } else if (type instanceof ZodCatch) {
    return getDiscriminator(type._def.innerType);
  } else {
    return [];
  }
};
var ZodDiscriminatedUnion = class _ZodDiscriminatedUnion extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.object) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const discriminator = this.discriminator;
    const discriminatorValue = ctx.data[discriminator];
    const option = this.optionsMap.get(discriminatorValue);
    if (!option) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_union_discriminator,
        options: Array.from(this.optionsMap.keys()),
        path: [discriminator]
      });
      return INVALID;
    }
    if (ctx.common.async) {
      return option._parseAsync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      });
    } else {
      return option._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      });
    }
  }
  get discriminator() {
    return this._def.discriminator;
  }
  get options() {
    return this._def.options;
  }
  get optionsMap() {
    return this._def.optionsMap;
  }
  /**
   * The constructor of the discriminated union schema. Its behaviour is very similar to that of the normal z.union() constructor.
   * However, it only allows a union of objects, all of which need to share a discriminator property. This property must
   * have a different value for each object in the union.
   * @param discriminator the name of the discriminator property
   * @param types an array of object schemas
   * @param params
   */
  static create(discriminator, options, params) {
    const optionsMap = /* @__PURE__ */ new Map();
    for (const type of options) {
      const discriminatorValues = getDiscriminator(type.shape[discriminator]);
      if (!discriminatorValues.length) {
        throw new Error(`A discriminator value for key \`${discriminator}\` could not be extracted from all schema options`);
      }
      for (const value of discriminatorValues) {
        if (optionsMap.has(value)) {
          throw new Error(`Discriminator property ${String(discriminator)} has duplicate value ${String(value)}`);
        }
        optionsMap.set(value, type);
      }
    }
    return new _ZodDiscriminatedUnion({
      typeName: ZodFirstPartyTypeKind.ZodDiscriminatedUnion,
      discriminator,
      options,
      optionsMap,
      ...processCreateParams(params)
    });
  }
};
function mergeValues(a, b) {
  const aType = getParsedType(a);
  const bType = getParsedType(b);
  if (a === b) {
    return { valid: true, data: a };
  } else if (aType === ZodParsedType.object && bType === ZodParsedType.object) {
    const bKeys = util.objectKeys(b);
    const sharedKeys = util.objectKeys(a).filter((key) => bKeys.indexOf(key) !== -1);
    const newObj = { ...a, ...b };
    for (const key of sharedKeys) {
      const sharedValue = mergeValues(a[key], b[key]);
      if (!sharedValue.valid) {
        return { valid: false };
      }
      newObj[key] = sharedValue.data;
    }
    return { valid: true, data: newObj };
  } else if (aType === ZodParsedType.array && bType === ZodParsedType.array) {
    if (a.length !== b.length) {
      return { valid: false };
    }
    const newArray = [];
    for (let index = 0; index < a.length; index++) {
      const itemA = a[index];
      const itemB = b[index];
      const sharedValue = mergeValues(itemA, itemB);
      if (!sharedValue.valid) {
        return { valid: false };
      }
      newArray.push(sharedValue.data);
    }
    return { valid: true, data: newArray };
  } else if (aType === ZodParsedType.date && bType === ZodParsedType.date && +a === +b) {
    return { valid: true, data: a };
  } else {
    return { valid: false };
  }
}
var ZodIntersection = class extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    const handleParsed = (parsedLeft, parsedRight) => {
      if (isAborted(parsedLeft) || isAborted(parsedRight)) {
        return INVALID;
      }
      const merged = mergeValues(parsedLeft.value, parsedRight.value);
      if (!merged.valid) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.invalid_intersection_types
        });
        return INVALID;
      }
      if (isDirty(parsedLeft) || isDirty(parsedRight)) {
        status.dirty();
      }
      return { status: status.value, value: merged.data };
    };
    if (ctx.common.async) {
      return Promise.all([
        this._def.left._parseAsync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        }),
        this._def.right._parseAsync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        })
      ]).then(([left, right]) => handleParsed(left, right));
    } else {
      return handleParsed(this._def.left._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      }), this._def.right._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      }));
    }
  }
};
ZodIntersection.create = (left, right, params) => {
  return new ZodIntersection({
    left,
    right,
    typeName: ZodFirstPartyTypeKind.ZodIntersection,
    ...processCreateParams(params)
  });
};
var ZodTuple = class _ZodTuple extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.array) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.array,
        received: ctx.parsedType
      });
      return INVALID;
    }
    if (ctx.data.length < this._def.items.length) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.too_small,
        minimum: this._def.items.length,
        inclusive: true,
        exact: false,
        type: "array"
      });
      return INVALID;
    }
    const rest = this._def.rest;
    if (!rest && ctx.data.length > this._def.items.length) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.too_big,
        maximum: this._def.items.length,
        inclusive: true,
        exact: false,
        type: "array"
      });
      status.dirty();
    }
    const items = [...ctx.data].map((item, itemIndex) => {
      const schema = this._def.items[itemIndex] || this._def.rest;
      if (!schema)
        return null;
      return schema._parse(new ParseInputLazyPath(ctx, item, ctx.path, itemIndex));
    }).filter((x) => !!x);
    if (ctx.common.async) {
      return Promise.all(items).then((results) => {
        return ParseStatus.mergeArray(status, results);
      });
    } else {
      return ParseStatus.mergeArray(status, items);
    }
  }
  get items() {
    return this._def.items;
  }
  rest(rest) {
    return new _ZodTuple({
      ...this._def,
      rest
    });
  }
};
ZodTuple.create = (schemas, params) => {
  if (!Array.isArray(schemas)) {
    throw new Error("You must pass an array of schemas to z.tuple([ ... ])");
  }
  return new ZodTuple({
    items: schemas,
    typeName: ZodFirstPartyTypeKind.ZodTuple,
    rest: null,
    ...processCreateParams(params)
  });
};
var ZodRecord = class _ZodRecord extends ZodType {
  get keySchema() {
    return this._def.keyType;
  }
  get valueSchema() {
    return this._def.valueType;
  }
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.object) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.object,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const pairs = [];
    const keyType = this._def.keyType;
    const valueType = this._def.valueType;
    for (const key in ctx.data) {
      pairs.push({
        key: keyType._parse(new ParseInputLazyPath(ctx, key, ctx.path, key)),
        value: valueType._parse(new ParseInputLazyPath(ctx, ctx.data[key], ctx.path, key)),
        alwaysSet: key in ctx.data
      });
    }
    if (ctx.common.async) {
      return ParseStatus.mergeObjectAsync(status, pairs);
    } else {
      return ParseStatus.mergeObjectSync(status, pairs);
    }
  }
  get element() {
    return this._def.valueType;
  }
  static create(first, second, third) {
    if (second instanceof ZodType) {
      return new _ZodRecord({
        keyType: first,
        valueType: second,
        typeName: ZodFirstPartyTypeKind.ZodRecord,
        ...processCreateParams(third)
      });
    }
    return new _ZodRecord({
      keyType: ZodString.create(),
      valueType: first,
      typeName: ZodFirstPartyTypeKind.ZodRecord,
      ...processCreateParams(second)
    });
  }
};
var ZodMap = class extends ZodType {
  get keySchema() {
    return this._def.keyType;
  }
  get valueSchema() {
    return this._def.valueType;
  }
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.map) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.map,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const keyType = this._def.keyType;
    const valueType = this._def.valueType;
    const pairs = [...ctx.data.entries()].map(([key, value], index) => {
      return {
        key: keyType._parse(new ParseInputLazyPath(ctx, key, ctx.path, [index, "key"])),
        value: valueType._parse(new ParseInputLazyPath(ctx, value, ctx.path, [index, "value"]))
      };
    });
    if (ctx.common.async) {
      const finalMap = /* @__PURE__ */ new Map();
      return Promise.resolve().then(async () => {
        for (const pair of pairs) {
          const key = await pair.key;
          const value = await pair.value;
          if (key.status === "aborted" || value.status === "aborted") {
            return INVALID;
          }
          if (key.status === "dirty" || value.status === "dirty") {
            status.dirty();
          }
          finalMap.set(key.value, value.value);
        }
        return { status: status.value, value: finalMap };
      });
    } else {
      const finalMap = /* @__PURE__ */ new Map();
      for (const pair of pairs) {
        const key = pair.key;
        const value = pair.value;
        if (key.status === "aborted" || value.status === "aborted") {
          return INVALID;
        }
        if (key.status === "dirty" || value.status === "dirty") {
          status.dirty();
        }
        finalMap.set(key.value, value.value);
      }
      return { status: status.value, value: finalMap };
    }
  }
};
ZodMap.create = (keyType, valueType, params) => {
  return new ZodMap({
    valueType,
    keyType,
    typeName: ZodFirstPartyTypeKind.ZodMap,
    ...processCreateParams(params)
  });
};
var ZodSet = class _ZodSet extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.set) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.set,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const def = this._def;
    if (def.minSize !== null) {
      if (ctx.data.size < def.minSize.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_small,
          minimum: def.minSize.value,
          type: "set",
          inclusive: true,
          exact: false,
          message: def.minSize.message
        });
        status.dirty();
      }
    }
    if (def.maxSize !== null) {
      if (ctx.data.size > def.maxSize.value) {
        addIssueToContext(ctx, {
          code: ZodIssueCode.too_big,
          maximum: def.maxSize.value,
          type: "set",
          inclusive: true,
          exact: false,
          message: def.maxSize.message
        });
        status.dirty();
      }
    }
    const valueType = this._def.valueType;
    function finalizeSet(elements2) {
      const parsedSet = /* @__PURE__ */ new Set();
      for (const element of elements2) {
        if (element.status === "aborted")
          return INVALID;
        if (element.status === "dirty")
          status.dirty();
        parsedSet.add(element.value);
      }
      return { status: status.value, value: parsedSet };
    }
    const elements = [...ctx.data.values()].map((item, i) => valueType._parse(new ParseInputLazyPath(ctx, item, ctx.path, i)));
    if (ctx.common.async) {
      return Promise.all(elements).then((elements2) => finalizeSet(elements2));
    } else {
      return finalizeSet(elements);
    }
  }
  min(minSize, message) {
    return new _ZodSet({
      ...this._def,
      minSize: { value: minSize, message: errorUtil.toString(message) }
    });
  }
  max(maxSize, message) {
    return new _ZodSet({
      ...this._def,
      maxSize: { value: maxSize, message: errorUtil.toString(message) }
    });
  }
  size(size, message) {
    return this.min(size, message).max(size, message);
  }
  nonempty(message) {
    return this.min(1, message);
  }
};
ZodSet.create = (valueType, params) => {
  return new ZodSet({
    valueType,
    minSize: null,
    maxSize: null,
    typeName: ZodFirstPartyTypeKind.ZodSet,
    ...processCreateParams(params)
  });
};
var ZodFunction = class _ZodFunction extends ZodType {
  constructor() {
    super(...arguments);
    this.validate = this.implement;
  }
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.function) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.function,
        received: ctx.parsedType
      });
      return INVALID;
    }
    function makeArgsIssue(args, error) {
      return makeIssue({
        data: args,
        path: ctx.path,
        errorMaps: [ctx.common.contextualErrorMap, ctx.schemaErrorMap, getErrorMap(), en_default].filter((x) => !!x),
        issueData: {
          code: ZodIssueCode.invalid_arguments,
          argumentsError: error
        }
      });
    }
    function makeReturnsIssue(returns, error) {
      return makeIssue({
        data: returns,
        path: ctx.path,
        errorMaps: [ctx.common.contextualErrorMap, ctx.schemaErrorMap, getErrorMap(), en_default].filter((x) => !!x),
        issueData: {
          code: ZodIssueCode.invalid_return_type,
          returnTypeError: error
        }
      });
    }
    const params = { errorMap: ctx.common.contextualErrorMap };
    const fn = ctx.data;
    if (this._def.returns instanceof ZodPromise) {
      const me = this;
      return OK(async function(...args) {
        const error = new ZodError([]);
        const parsedArgs = await me._def.args.parseAsync(args, params).catch((e) => {
          error.addIssue(makeArgsIssue(args, e));
          throw error;
        });
        const result = await Reflect.apply(fn, this, parsedArgs);
        const parsedReturns = await me._def.returns._def.type.parseAsync(result, params).catch((e) => {
          error.addIssue(makeReturnsIssue(result, e));
          throw error;
        });
        return parsedReturns;
      });
    } else {
      const me = this;
      return OK(function(...args) {
        const parsedArgs = me._def.args.safeParse(args, params);
        if (!parsedArgs.success) {
          throw new ZodError([makeArgsIssue(args, parsedArgs.error)]);
        }
        const result = Reflect.apply(fn, this, parsedArgs.data);
        const parsedReturns = me._def.returns.safeParse(result, params);
        if (!parsedReturns.success) {
          throw new ZodError([makeReturnsIssue(result, parsedReturns.error)]);
        }
        return parsedReturns.data;
      });
    }
  }
  parameters() {
    return this._def.args;
  }
  returnType() {
    return this._def.returns;
  }
  args(...items) {
    return new _ZodFunction({
      ...this._def,
      args: ZodTuple.create(items).rest(ZodUnknown.create())
    });
  }
  returns(returnType) {
    return new _ZodFunction({
      ...this._def,
      returns: returnType
    });
  }
  implement(func) {
    const validatedFunc = this.parse(func);
    return validatedFunc;
  }
  strictImplement(func) {
    const validatedFunc = this.parse(func);
    return validatedFunc;
  }
  static create(args, returns, params) {
    return new _ZodFunction({
      args: args ? args : ZodTuple.create([]).rest(ZodUnknown.create()),
      returns: returns || ZodUnknown.create(),
      typeName: ZodFirstPartyTypeKind.ZodFunction,
      ...processCreateParams(params)
    });
  }
};
var ZodLazy = class extends ZodType {
  get schema() {
    return this._def.getter();
  }
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const lazySchema = this._def.getter();
    return lazySchema._parse({ data: ctx.data, path: ctx.path, parent: ctx });
  }
};
ZodLazy.create = (getter, params) => {
  return new ZodLazy({
    getter,
    typeName: ZodFirstPartyTypeKind.ZodLazy,
    ...processCreateParams(params)
  });
};
var ZodLiteral = class extends ZodType {
  _parse(input) {
    if (input.data !== this._def.value) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_literal,
        expected: this._def.value
      });
      return INVALID;
    }
    return { status: "valid", value: input.data };
  }
  get value() {
    return this._def.value;
  }
};
ZodLiteral.create = (value, params) => {
  return new ZodLiteral({
    value,
    typeName: ZodFirstPartyTypeKind.ZodLiteral,
    ...processCreateParams(params)
  });
};
function createZodEnum(values, params) {
  return new ZodEnum({
    values,
    typeName: ZodFirstPartyTypeKind.ZodEnum,
    ...processCreateParams(params)
  });
}
var ZodEnum = class _ZodEnum extends ZodType {
  _parse(input) {
    if (typeof input.data !== "string") {
      const ctx = this._getOrReturnCtx(input);
      const expectedValues = this._def.values;
      addIssueToContext(ctx, {
        expected: util.joinValues(expectedValues),
        received: ctx.parsedType,
        code: ZodIssueCode.invalid_type
      });
      return INVALID;
    }
    if (!this._cache) {
      this._cache = new Set(this._def.values);
    }
    if (!this._cache.has(input.data)) {
      const ctx = this._getOrReturnCtx(input);
      const expectedValues = this._def.values;
      addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_enum_value,
        options: expectedValues
      });
      return INVALID;
    }
    return OK(input.data);
  }
  get options() {
    return this._def.values;
  }
  get enum() {
    const enumValues = {};
    for (const val of this._def.values) {
      enumValues[val] = val;
    }
    return enumValues;
  }
  get Values() {
    const enumValues = {};
    for (const val of this._def.values) {
      enumValues[val] = val;
    }
    return enumValues;
  }
  get Enum() {
    const enumValues = {};
    for (const val of this._def.values) {
      enumValues[val] = val;
    }
    return enumValues;
  }
  extract(values, newDef = this._def) {
    return _ZodEnum.create(values, {
      ...this._def,
      ...newDef
    });
  }
  exclude(values, newDef = this._def) {
    return _ZodEnum.create(this.options.filter((opt) => !values.includes(opt)), {
      ...this._def,
      ...newDef
    });
  }
};
ZodEnum.create = createZodEnum;
var ZodNativeEnum = class extends ZodType {
  _parse(input) {
    const nativeEnumValues = util.getValidEnumValues(this._def.values);
    const ctx = this._getOrReturnCtx(input);
    if (ctx.parsedType !== ZodParsedType.string && ctx.parsedType !== ZodParsedType.number) {
      const expectedValues = util.objectValues(nativeEnumValues);
      addIssueToContext(ctx, {
        expected: util.joinValues(expectedValues),
        received: ctx.parsedType,
        code: ZodIssueCode.invalid_type
      });
      return INVALID;
    }
    if (!this._cache) {
      this._cache = new Set(util.getValidEnumValues(this._def.values));
    }
    if (!this._cache.has(input.data)) {
      const expectedValues = util.objectValues(nativeEnumValues);
      addIssueToContext(ctx, {
        received: ctx.data,
        code: ZodIssueCode.invalid_enum_value,
        options: expectedValues
      });
      return INVALID;
    }
    return OK(input.data);
  }
  get enum() {
    return this._def.values;
  }
};
ZodNativeEnum.create = (values, params) => {
  return new ZodNativeEnum({
    values,
    typeName: ZodFirstPartyTypeKind.ZodNativeEnum,
    ...processCreateParams(params)
  });
};
var ZodPromise = class extends ZodType {
  unwrap() {
    return this._def.type;
  }
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    if (ctx.parsedType !== ZodParsedType.promise && ctx.common.async === false) {
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.promise,
        received: ctx.parsedType
      });
      return INVALID;
    }
    const promisified = ctx.parsedType === ZodParsedType.promise ? ctx.data : Promise.resolve(ctx.data);
    return OK(promisified.then((data) => {
      return this._def.type.parseAsync(data, {
        path: ctx.path,
        errorMap: ctx.common.contextualErrorMap
      });
    }));
  }
};
ZodPromise.create = (schema, params) => {
  return new ZodPromise({
    type: schema,
    typeName: ZodFirstPartyTypeKind.ZodPromise,
    ...processCreateParams(params)
  });
};
var ZodEffects = class extends ZodType {
  innerType() {
    return this._def.schema;
  }
  sourceType() {
    return this._def.schema._def.typeName === ZodFirstPartyTypeKind.ZodEffects ? this._def.schema.sourceType() : this._def.schema;
  }
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    const effect = this._def.effect || null;
    const checkCtx = {
      addIssue: (arg) => {
        addIssueToContext(ctx, arg);
        if (arg.fatal) {
          status.abort();
        } else {
          status.dirty();
        }
      },
      get path() {
        return ctx.path;
      }
    };
    checkCtx.addIssue = checkCtx.addIssue.bind(checkCtx);
    if (effect.type === "preprocess") {
      const processed = effect.transform(ctx.data, checkCtx);
      if (ctx.common.async) {
        return Promise.resolve(processed).then(async (processed2) => {
          if (status.value === "aborted")
            return INVALID;
          const result = await this._def.schema._parseAsync({
            data: processed2,
            path: ctx.path,
            parent: ctx
          });
          if (result.status === "aborted")
            return INVALID;
          if (result.status === "dirty")
            return DIRTY(result.value);
          if (status.value === "dirty")
            return DIRTY(result.value);
          return result;
        });
      } else {
        if (status.value === "aborted")
          return INVALID;
        const result = this._def.schema._parseSync({
          data: processed,
          path: ctx.path,
          parent: ctx
        });
        if (result.status === "aborted")
          return INVALID;
        if (result.status === "dirty")
          return DIRTY(result.value);
        if (status.value === "dirty")
          return DIRTY(result.value);
        return result;
      }
    }
    if (effect.type === "refinement") {
      const executeRefinement = (acc) => {
        const result = effect.refinement(acc, checkCtx);
        if (ctx.common.async) {
          return Promise.resolve(result);
        }
        if (result instanceof Promise) {
          throw new Error("Async refinement encountered during synchronous parse operation. Use .parseAsync instead.");
        }
        return acc;
      };
      if (ctx.common.async === false) {
        const inner = this._def.schema._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        if (inner.status === "aborted")
          return INVALID;
        if (inner.status === "dirty")
          status.dirty();
        executeRefinement(inner.value);
        return { status: status.value, value: inner.value };
      } else {
        return this._def.schema._parseAsync({ data: ctx.data, path: ctx.path, parent: ctx }).then((inner) => {
          if (inner.status === "aborted")
            return INVALID;
          if (inner.status === "dirty")
            status.dirty();
          return executeRefinement(inner.value).then(() => {
            return { status: status.value, value: inner.value };
          });
        });
      }
    }
    if (effect.type === "transform") {
      if (ctx.common.async === false) {
        const base = this._def.schema._parseSync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        if (!isValid(base))
          return INVALID;
        const result = effect.transform(base.value, checkCtx);
        if (result instanceof Promise) {
          throw new Error(`Asynchronous transform encountered during synchronous parse operation. Use .parseAsync instead.`);
        }
        return { status: status.value, value: result };
      } else {
        return this._def.schema._parseAsync({ data: ctx.data, path: ctx.path, parent: ctx }).then((base) => {
          if (!isValid(base))
            return INVALID;
          return Promise.resolve(effect.transform(base.value, checkCtx)).then((result) => ({
            status: status.value,
            value: result
          }));
        });
      }
    }
    util.assertNever(effect);
  }
};
ZodEffects.create = (schema, effect, params) => {
  return new ZodEffects({
    schema,
    typeName: ZodFirstPartyTypeKind.ZodEffects,
    effect,
    ...processCreateParams(params)
  });
};
ZodEffects.createWithPreprocess = (preprocess, schema, params) => {
  return new ZodEffects({
    schema,
    effect: { type: "preprocess", transform: preprocess },
    typeName: ZodFirstPartyTypeKind.ZodEffects,
    ...processCreateParams(params)
  });
};
var ZodOptional = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType === ZodParsedType.undefined) {
      return OK(void 0);
    }
    return this._def.innerType._parse(input);
  }
  unwrap() {
    return this._def.innerType;
  }
};
ZodOptional.create = (type, params) => {
  return new ZodOptional({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodOptional,
    ...processCreateParams(params)
  });
};
var ZodNullable = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType === ZodParsedType.null) {
      return OK(null);
    }
    return this._def.innerType._parse(input);
  }
  unwrap() {
    return this._def.innerType;
  }
};
ZodNullable.create = (type, params) => {
  return new ZodNullable({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodNullable,
    ...processCreateParams(params)
  });
};
var ZodDefault = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    let data = ctx.data;
    if (ctx.parsedType === ZodParsedType.undefined) {
      data = this._def.defaultValue();
    }
    return this._def.innerType._parse({
      data,
      path: ctx.path,
      parent: ctx
    });
  }
  removeDefault() {
    return this._def.innerType;
  }
};
ZodDefault.create = (type, params) => {
  return new ZodDefault({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodDefault,
    defaultValue: typeof params.default === "function" ? params.default : () => params.default,
    ...processCreateParams(params)
  });
};
var ZodCatch = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const newCtx = {
      ...ctx,
      common: {
        ...ctx.common,
        issues: []
      }
    };
    const result = this._def.innerType._parse({
      data: newCtx.data,
      path: newCtx.path,
      parent: {
        ...newCtx
      }
    });
    if (isAsync(result)) {
      return result.then((result2) => {
        return {
          status: "valid",
          value: result2.status === "valid" ? result2.value : this._def.catchValue({
            get error() {
              return new ZodError(newCtx.common.issues);
            },
            input: newCtx.data
          })
        };
      });
    } else {
      return {
        status: "valid",
        value: result.status === "valid" ? result.value : this._def.catchValue({
          get error() {
            return new ZodError(newCtx.common.issues);
          },
          input: newCtx.data
        })
      };
    }
  }
  removeCatch() {
    return this._def.innerType;
  }
};
ZodCatch.create = (type, params) => {
  return new ZodCatch({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodCatch,
    catchValue: typeof params.catch === "function" ? params.catch : () => params.catch,
    ...processCreateParams(params)
  });
};
var ZodNaN = class extends ZodType {
  _parse(input) {
    const parsedType = this._getType(input);
    if (parsedType !== ZodParsedType.nan) {
      const ctx = this._getOrReturnCtx(input);
      addIssueToContext(ctx, {
        code: ZodIssueCode.invalid_type,
        expected: ZodParsedType.nan,
        received: ctx.parsedType
      });
      return INVALID;
    }
    return { status: "valid", value: input.data };
  }
};
ZodNaN.create = (params) => {
  return new ZodNaN({
    typeName: ZodFirstPartyTypeKind.ZodNaN,
    ...processCreateParams(params)
  });
};
var BRAND = Symbol("zod_brand");
var ZodBranded = class extends ZodType {
  _parse(input) {
    const { ctx } = this._processInputParams(input);
    const data = ctx.data;
    return this._def.type._parse({
      data,
      path: ctx.path,
      parent: ctx
    });
  }
  unwrap() {
    return this._def.type;
  }
};
var ZodPipeline = class _ZodPipeline extends ZodType {
  _parse(input) {
    const { status, ctx } = this._processInputParams(input);
    if (ctx.common.async) {
      const handleAsync = async () => {
        const inResult = await this._def.in._parseAsync({
          data: ctx.data,
          path: ctx.path,
          parent: ctx
        });
        if (inResult.status === "aborted")
          return INVALID;
        if (inResult.status === "dirty") {
          status.dirty();
          return DIRTY(inResult.value);
        } else {
          return this._def.out._parseAsync({
            data: inResult.value,
            path: ctx.path,
            parent: ctx
          });
        }
      };
      return handleAsync();
    } else {
      const inResult = this._def.in._parseSync({
        data: ctx.data,
        path: ctx.path,
        parent: ctx
      });
      if (inResult.status === "aborted")
        return INVALID;
      if (inResult.status === "dirty") {
        status.dirty();
        return {
          status: "dirty",
          value: inResult.value
        };
      } else {
        return this._def.out._parseSync({
          data: inResult.value,
          path: ctx.path,
          parent: ctx
        });
      }
    }
  }
  static create(a, b) {
    return new _ZodPipeline({
      in: a,
      out: b,
      typeName: ZodFirstPartyTypeKind.ZodPipeline
    });
  }
};
var ZodReadonly = class extends ZodType {
  _parse(input) {
    const result = this._def.innerType._parse(input);
    const freeze = (data) => {
      if (isValid(data)) {
        data.value = Object.freeze(data.value);
      }
      return data;
    };
    return isAsync(result) ? result.then((data) => freeze(data)) : freeze(result);
  }
  unwrap() {
    return this._def.innerType;
  }
};
ZodReadonly.create = (type, params) => {
  return new ZodReadonly({
    innerType: type,
    typeName: ZodFirstPartyTypeKind.ZodReadonly,
    ...processCreateParams(params)
  });
};
function cleanParams(params, data) {
  const p = typeof params === "function" ? params(data) : typeof params === "string" ? { message: params } : params;
  const p2 = typeof p === "string" ? { message: p } : p;
  return p2;
}
function custom(check, _params = {}, fatal) {
  if (check)
    return ZodAny.create().superRefine((data, ctx) => {
      const r = check(data);
      if (r instanceof Promise) {
        return r.then((r2) => {
          if (!r2) {
            const params = cleanParams(_params, data);
            const _fatal = params.fatal ?? fatal ?? true;
            ctx.addIssue({ code: "custom", ...params, fatal: _fatal });
          }
        });
      }
      if (!r) {
        const params = cleanParams(_params, data);
        const _fatal = params.fatal ?? fatal ?? true;
        ctx.addIssue({ code: "custom", ...params, fatal: _fatal });
      }
      return;
    });
  return ZodAny.create();
}
var late = {
  object: ZodObject.lazycreate
};
var ZodFirstPartyTypeKind;
(function(ZodFirstPartyTypeKind2) {
  ZodFirstPartyTypeKind2["ZodString"] = "ZodString";
  ZodFirstPartyTypeKind2["ZodNumber"] = "ZodNumber";
  ZodFirstPartyTypeKind2["ZodNaN"] = "ZodNaN";
  ZodFirstPartyTypeKind2["ZodBigInt"] = "ZodBigInt";
  ZodFirstPartyTypeKind2["ZodBoolean"] = "ZodBoolean";
  ZodFirstPartyTypeKind2["ZodDate"] = "ZodDate";
  ZodFirstPartyTypeKind2["ZodSymbol"] = "ZodSymbol";
  ZodFirstPartyTypeKind2["ZodUndefined"] = "ZodUndefined";
  ZodFirstPartyTypeKind2["ZodNull"] = "ZodNull";
  ZodFirstPartyTypeKind2["ZodAny"] = "ZodAny";
  ZodFirstPartyTypeKind2["ZodUnknown"] = "ZodUnknown";
  ZodFirstPartyTypeKind2["ZodNever"] = "ZodNever";
  ZodFirstPartyTypeKind2["ZodVoid"] = "ZodVoid";
  ZodFirstPartyTypeKind2["ZodArray"] = "ZodArray";
  ZodFirstPartyTypeKind2["ZodObject"] = "ZodObject";
  ZodFirstPartyTypeKind2["ZodUnion"] = "ZodUnion";
  ZodFirstPartyTypeKind2["ZodDiscriminatedUnion"] = "ZodDiscriminatedUnion";
  ZodFirstPartyTypeKind2["ZodIntersection"] = "ZodIntersection";
  ZodFirstPartyTypeKind2["ZodTuple"] = "ZodTuple";
  ZodFirstPartyTypeKind2["ZodRecord"] = "ZodRecord";
  ZodFirstPartyTypeKind2["ZodMap"] = "ZodMap";
  ZodFirstPartyTypeKind2["ZodSet"] = "ZodSet";
  ZodFirstPartyTypeKind2["ZodFunction"] = "ZodFunction";
  ZodFirstPartyTypeKind2["ZodLazy"] = "ZodLazy";
  ZodFirstPartyTypeKind2["ZodLiteral"] = "ZodLiteral";
  ZodFirstPartyTypeKind2["ZodEnum"] = "ZodEnum";
  ZodFirstPartyTypeKind2["ZodEffects"] = "ZodEffects";
  ZodFirstPartyTypeKind2["ZodNativeEnum"] = "ZodNativeEnum";
  ZodFirstPartyTypeKind2["ZodOptional"] = "ZodOptional";
  ZodFirstPartyTypeKind2["ZodNullable"] = "ZodNullable";
  ZodFirstPartyTypeKind2["ZodDefault"] = "ZodDefault";
  ZodFirstPartyTypeKind2["ZodCatch"] = "ZodCatch";
  ZodFirstPartyTypeKind2["ZodPromise"] = "ZodPromise";
  ZodFirstPartyTypeKind2["ZodBranded"] = "ZodBranded";
  ZodFirstPartyTypeKind2["ZodPipeline"] = "ZodPipeline";
  ZodFirstPartyTypeKind2["ZodReadonly"] = "ZodReadonly";
})(ZodFirstPartyTypeKind || (ZodFirstPartyTypeKind = {}));
var instanceOfType = (cls, params = {
  message: `Input not instance of ${cls.name}`
}) => custom((data) => data instanceof cls, params);
var stringType = ZodString.create;
var numberType = ZodNumber.create;
var nanType = ZodNaN.create;
var bigIntType = ZodBigInt.create;
var booleanType = ZodBoolean.create;
var dateType = ZodDate.create;
var symbolType = ZodSymbol.create;
var undefinedType = ZodUndefined.create;
var nullType = ZodNull.create;
var anyType = ZodAny.create;
var unknownType = ZodUnknown.create;
var neverType = ZodNever.create;
var voidType = ZodVoid.create;
var arrayType = ZodArray.create;
var objectType = ZodObject.create;
var strictObjectType = ZodObject.strictCreate;
var unionType = ZodUnion.create;
var discriminatedUnionType = ZodDiscriminatedUnion.create;
var intersectionType = ZodIntersection.create;
var tupleType = ZodTuple.create;
var recordType = ZodRecord.create;
var mapType = ZodMap.create;
var setType = ZodSet.create;
var functionType = ZodFunction.create;
var lazyType = ZodLazy.create;
var literalType = ZodLiteral.create;
var enumType = ZodEnum.create;
var nativeEnumType = ZodNativeEnum.create;
var promiseType = ZodPromise.create;
var effectsType = ZodEffects.create;
var optionalType = ZodOptional.create;
var nullableType = ZodNullable.create;
var preprocessType = ZodEffects.createWithPreprocess;
var pipelineType = ZodPipeline.create;
var ostring = () => stringType().optional();
var onumber = () => numberType().optional();
var oboolean = () => booleanType().optional();
var coerce = {
  string: ((arg) => ZodString.create({ ...arg, coerce: true })),
  number: ((arg) => ZodNumber.create({ ...arg, coerce: true })),
  boolean: ((arg) => ZodBoolean.create({
    ...arg,
    coerce: true
  })),
  bigint: ((arg) => ZodBigInt.create({ ...arg, coerce: true })),
  date: ((arg) => ZodDate.create({ ...arg, coerce: true }))
};
var NEVER = INVALID;

// ../bridge/dist/types.js
var ExternalAgentStateSchema = external_exports.string().optional().transform((raw) => {
  switch (raw) {
    case "working":
    case "running":
    case "active":
    case "monitoring":
      return "working";
    case "blocked":
    case "permission":
      return "blocked";
    case "waiting":
    case "needs_input":
    case "input_required":
      return "waiting";
    case "done":
    case "idle":
    case "completed":
      return "done";
    case "disconnected":
    case "offline":
    case "unverifiable":
      return "disconnected";
    default:
      return "disconnected";
  }
});
var HostProjectSchema = external_exports.object({
  id: external_exports.string().min(1),
  name: external_exports.string().optional(),
  kind: external_exports.enum(["git", "folder"]).optional(),
  hostId: external_exports.string().nullable().optional(),
  path: external_exports.string().optional(),
  hidden: external_exports.boolean().optional()
}).passthrough();
var HostProjectListSchema = external_exports.object({
  projects: external_exports.array(HostProjectSchema).optional().default([]),
  truncated: external_exports.boolean().optional().default(false)
}).passthrough();
var HostWorkspaceStatusSchema = external_exports.object({
  state: external_exports.string().optional(),
  unread: external_exports.boolean().optional(),
  terminalCount: external_exports.number().optional(),
  lastActivityAt: external_exports.number().nullable().optional()
}).passthrough();
var HostWorkspaceSchema = external_exports.object({
  id: external_exports.string().min(1),
  kind: external_exports.enum(["worktree", "folder"]).optional().default("worktree"),
  name: external_exports.string().optional(),
  project: external_exports.string().nullable().optional(),
  projectId: external_exports.string().nullable().optional(),
  path: external_exports.string().optional().default(""),
  branch: external_exports.string().nullable().optional(),
  hostId: external_exports.string().nullable().optional(),
  status: HostWorkspaceStatusSchema.optional()
}).passthrough();
var HostWorkspaceListSchema = external_exports.object({
  workspaces: external_exports.array(HostWorkspaceSchema).optional().default([]),
  truncated: external_exports.boolean().optional().default(false)
}).passthrough();
var HostAgentRowSchema = external_exports.object({
  terminalId: external_exports.string().nullable().optional(),
  title: external_exports.string().nullable().optional(),
  agent: external_exports.string().nullable().optional(),
  state: ExternalAgentStateSchema,
  stateStartedAt: external_exports.number().optional(),
  sessionId: external_exports.string().nullable().optional(),
  task: external_exports.object({
    title: external_exports.string().optional()
  }).passthrough().nullable().optional()
}).passthrough();
var HostAgentsListSchema = external_exports.object({
  agents: external_exports.array(HostAgentRowSchema).optional().default([])
}).passthrough();
var HostAgentStatusChangedSchema = external_exports.object({
  workspaceId: external_exports.string().nullable().optional(),
  workspaceListId: external_exports.string().nullable().optional(),
  paneKey: external_exports.string().optional(),
  terminalId: external_exports.string().nullable().optional(),
  title: external_exports.string().nullable().optional(),
  agent: external_exports.string().nullable().optional(),
  state: ExternalAgentStateSchema,
  receivedAt: external_exports.number().optional(),
  sessionId: external_exports.string().nullable().optional(),
  mainAgent: external_exports.object({
    state: ExternalAgentStateSchema,
    outcome: external_exports.string().optional(),
    stateStartedAt: external_exports.number().optional()
  }).passthrough().optional()
}).passthrough();
var HostWorkspaceEventSchema = external_exports.object({
  workspaceId: external_exports.string().min(1).optional(),
  workspaceListId: external_exports.string().min(1).optional(),
  kind: external_exports.enum(["worktree", "folder"]).optional(),
  path: external_exports.string().optional(),
  branch: external_exports.string().optional()
}).passthrough();
var HostToolHookSchema = external_exports.object({
  agent: external_exports.string().optional().default("agent"),
  workspaceId: external_exports.string().nullable().optional(),
  terminalId: external_exports.string().nullable().optional(),
  tool: external_exports.string().optional().default("tool"),
  input: external_exports.unknown().optional(),
  output: external_exports.unknown().optional(),
  callId: external_exports.string().optional()
}).passthrough();
var CliChildWorkViewSchema = external_exports.object({
  id: external_exports.string().min(1),
  providerId: external_exports.string().optional(),
  kind: external_exports.string().optional(),
  name: external_exports.string().optional(),
  description: external_exports.string().optional(),
  agentType: external_exports.string().optional(),
  state: ExternalAgentStateSchema,
  membership: external_exports.string().optional(),
  operation: external_exports.object({
    toolName: external_exports.string().optional(),
    input: external_exports.string().optional()
  }).passthrough().optional(),
  parentChildWorkId: external_exports.string().optional(),
  firstObservedAt: external_exports.number().optional(),
  observedAt: external_exports.number().optional()
}).passthrough();
var CliWorktreeAgentRowSchema = external_exports.object({
  paneKey: external_exports.string().optional(),
  address: external_exports.string().optional(),
  orcaSessionId: external_exports.string().nullable().optional(),
  parentPaneKey: external_exports.string().nullable().optional(),
  state: ExternalAgentStateSchema,
  agentType: external_exports.string().nullable().optional(),
  prompt: external_exports.string().optional(),
  taskId: external_exports.string().nullable().optional(),
  taskTitle: external_exports.string().nullable().optional(),
  displayName: external_exports.string().nullable().optional(),
  conversationName: external_exports.string().optional(),
  toolName: external_exports.string().nullable().optional(),
  toolInput: external_exports.string().nullable().optional(),
  stateStartedAt: external_exports.number().optional(),
  updatedAt: external_exports.number().optional(),
  orchestration: external_exports.object({
    taskId: external_exports.string().optional(),
    dispatchId: external_exports.string().optional(),
    taskTitle: external_exports.string().optional(),
    displayName: external_exports.string().optional()
  }).passthrough().nullable().optional(),
  children: external_exports.array(external_exports.unknown()).optional(),
  subagents: external_exports.array(external_exports.unknown()).optional()
}).passthrough();
var CliSubagentLegacyRowSchema = external_exports.object({
  id: external_exports.string().optional(),
  name: external_exports.string().optional(),
  title: external_exports.string().optional(),
  state: ExternalAgentStateSchema,
  toolName: external_exports.string().nullable().optional()
}).passthrough();
var CliWorktreePsRowSchema = external_exports.object({
  workspaceKind: external_exports.string().optional(),
  worktreeId: external_exports.string().optional(),
  id: external_exports.string().optional(),
  repoId: external_exports.string().optional(),
  repo: external_exports.string().optional(),
  path: external_exports.string().optional().default(""),
  branch: external_exports.string().nullable().optional(),
  displayName: external_exports.string().optional(),
  name: external_exports.string().optional(),
  hostId: external_exports.string().nullable().optional(),
  lastActivityAt: external_exports.number().nullable().optional(),
  status: external_exports.unknown().optional(),
  agents: external_exports.array(external_exports.unknown()).optional().default([])
}).passthrough();
var CliWorktreePsEnvelopeSchema = external_exports.object({
  ok: external_exports.boolean().optional(),
  result: external_exports.object({
    worktrees: external_exports.array(external_exports.unknown()).optional().default([])
  }).passthrough().optional(),
  worktrees: external_exports.array(external_exports.unknown()).optional()
}).passthrough();
var CliStatusEnvelopeSchema = external_exports.object({
  ok: external_exports.boolean().optional(),
  result: external_exports.object({
    ready: external_exports.boolean().optional(),
    running: external_exports.boolean().optional(),
    version: external_exports.string().optional()
  }).passthrough().optional()
}).passthrough();
var CliGateRowSchema = external_exports.object({
  id: external_exports.string().optional(),
  taskId: external_exports.string().optional(),
  task_id: external_exports.string().optional(),
  question: external_exports.string().optional(),
  options: external_exports.unknown().optional(),
  status: external_exports.string().optional(),
  createdAt: external_exports.number().optional(),
  workerId: external_exports.string().optional(),
  terminalId: external_exports.string().optional()
}).passthrough();
var CliGateListEnvelopeSchema = external_exports.object({
  ok: external_exports.boolean().optional(),
  result: external_exports.object({
    gates: external_exports.array(external_exports.unknown()).optional().default([])
  }).passthrough().optional(),
  gates: external_exports.array(external_exports.unknown()).optional()
}).passthrough();
var FIGMA_AGENT_PALETTE = [
  "#2563EB",
  // Royal Blue (Claude)
  "#7C3AED",
  // Vivid Violet (Codex)
  "#059669",
  // Emerald (Antigravity)
  "#EA580C",
  // Warm Orange (Subagent)
  "#DB2777",
  // Rose Pink (Gemini)
  "#0891B2",
  // Cyan
  "#4F46E5",
  // Indigo
  "#D97706",
  // Amber
  "#0D9488",
  // Teal
  "#BE123C"
  // Crimson
];
function pickAgentColor(seed, agentKind) {
  const normalized = (agentKind ?? "").toLowerCase();
  if (normalized.includes("claude"))
    return "#2563EB";
  if (normalized.includes("codex"))
    return "#7C3AED";
  if (normalized.includes("antigravity") || normalized.includes("agy"))
    return "#059669";
  if (normalized.includes("subagent"))
    return "#EA580C";
  if (normalized.includes("gemini"))
    return "#DB2777";
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = hash * 31 + seed.charCodeAt(i) >>> 0;
  }
  return FIGMA_AGENT_PALETTE[hash % FIGMA_AGENT_PALETTE.length] ?? "#2563EB";
}
function formatModelBadge(agentKind) {
  const kind = (agentKind ?? "").trim().toLowerCase();
  if (!kind)
    return "Agent";
  if (kind.includes("claude"))
    return "Claude";
  if (kind.includes("codex"))
    return "Codex";
  if (kind.includes("antigravity") || kind.includes("agy"))
    return "Agy";
  if (kind.includes("gemini"))
    return "Gemini";
  if (kind.includes("cursor"))
    return "Cursor";
  if (kind.includes("subagent"))
    return "\u5B50\u4EE3\u7406";
  if (kind.includes("hermes"))
    return "Hermes";
  if (kind.includes("opencode"))
    return "OpenCode";
  if (kind.includes("copilot"))
    return "Copilot";
  return kind.slice(0, 12);
}
function makeAvatarLabel(name) {
  const cleaned = name.trim();
  if (!cleaned)
    return "AI";
  const parts = cleaned.split(/[\s\-_/]+/).filter(Boolean);
  if (parts.length >= 2) {
    const first = parts[0]?.[0] ?? "";
    const second = parts[1]?.[0] ?? "";
    return `${first}${second}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}
function normalizeRelativePath(rawPath, workspaceRoot) {
  let cleaned = rawPath.trim().replace(/\\/g, "/");
  if (workspaceRoot) {
    const normalizedRoot = workspaceRoot.replace(/\\/g, "/").replace(/\/+$/, "");
    if (normalizedRoot && cleaned.startsWith(`${normalizedRoot}/`)) {
      cleaned = cleaned.slice(normalizedRoot.length + 1);
    }
  }
  return cleaned.replace(/^\.\//, "").replace(/^\/+/, "");
}
function deriveModulePath(filePath) {
  if (!filePath)
    return null;
  const parts = filePath.split("/").filter(Boolean);
  if (parts.length <= 1)
    return ".";
  if (parts.length === 2)
    return parts[0] ?? ".";
  return `${parts[0]}/${parts[1]}`;
}
function extractFilePathFromToolInput(input, workspaceRoot) {
  if (!input)
    return null;
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed)
      return null;
    try {
      const parsed = JSON.parse(trimmed);
      return extractFilePathFromToolInput(parsed, workspaceRoot);
    } catch {
      const match = trimmed.match(/([a-zA-Z0-9_./-]+\.[a-zA-Z0-9]{1,8})/);
      return match?.[1] ? normalizeRelativePath(match[1], workspaceRoot) : null;
    }
  }
  if (typeof input === "object") {
    const record = input;
    const candidateKeys = [
      "file_path",
      "filePath",
      "path",
      "Path",
      "target_file",
      "TargetFile",
      "file",
      "filename",
      "filepath"
    ];
    for (const key of candidateKeys) {
      const value = record[key];
      if (typeof value === "string" && value.trim()) {
        return normalizeRelativePath(value, workspaceRoot);
      }
    }
  }
  return null;
}
function formatChineseToolAction(toolName, filePath, lineDelta) {
  const shortFile = filePath ? filePath.split("/").pop() ?? filePath : null;
  const deltaSuffix = lineDelta && (lineDelta.added > 0 || lineDelta.removed > 0) ? ` (+${lineDelta.added} -${lineDelta.removed})` : "";
  const tool = (toolName ?? "").toLowerCase();
  if (tool.includes("edit") || tool.includes("write") || tool.includes("patch") || tool.includes("replace")) {
    return shortFile ? `\u6B63\u5728\u6539 ${shortFile}${deltaSuffix}` : "\u6B63\u5728\u4FEE\u6539\u4EE3\u7801\u6587\u4EF6";
  }
  if (tool.includes("read") || tool.includes("view") || tool.includes("grep") || tool.includes("glob") || tool.includes("search")) {
    return shortFile ? `\u6B63\u5728\u67E5\u9605 ${shortFile}` : "\u6B63\u5728\u68C0\u7D22\u4EE3\u7801\u4E0A\u4E0B\u6587";
  }
  if (tool.includes("test") || tool.includes("vitest") || tool.includes("jest") || tool.includes("pytest")) {
    return "\u6B63\u5728\u8FD0\u884C\u5355\u5143\u6D4B\u8BD5...";
  }
  if (tool.includes("bash") || tool.includes("shell") || tool.includes("command")) {
    return shortFile ? `\u6267\u884C\u547D\u4EE4\u5904\u7406 ${shortFile}` : "\u6B63\u5728\u6267\u884C\u7EC8\u7AEF\u547D\u4EE4";
  }
  if (shortFile) {
    return `\u5904\u7406\u4E2D\uFF1A${shortFile}${deltaSuffix}`;
  }
  return "\u6B63\u5728\u534F\u4F5C\u5F00\u53D1\u4E2D";
}
function formatDefaultStateLabel(state) {
  switch (state) {
    case "working":
      return "\u6B63\u5728\u5F00\u53D1\u4E2D";
    case "waiting":
      return "\u4E3E\u624B\uFF1A\u7B49\u5F85\u4F60\u7684\u786E\u8BA4";
    case "blocked":
      return "\u5361\u5728\u5BA1\u6279\uFF1A\u7B49\u4F60\u62CD\u677F";
    case "done":
      return "\u672C\u8F6E\u4EFB\u52A1\u5DF2\u5B8C\u6210";
    case "disconnected":
      return "\u8FDE\u63A5\u5DF2\u65AD\u5F00\uFF0C\u7B49\u5F85\u6062\u590D";
  }
}

// ../bridge/dist/state/collab-state-machine.js
import { randomUUID } from "node:crypto";
import path2 from "node:path";

// ../bridge/dist/adapters/git-scan.js
import { execFile } from "node:child_process";
import { existsSync, lstatSync, realpathSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
var execFileAsync = promisify(execFile);
var defaultGitRunner = async (args, cwd, timeoutMs) => {
  const { stdout, stderr } = await execFileAsync("git", args, {
    cwd,
    timeout: timeoutMs,
    maxBuffer: 4 * 1024 * 1024,
    env: {
      ...process.env,
      GIT_TERMINAL_PROMPT: "0",
      LC_ALL: "C"
    }
  });
  return { stdout, stderr };
};
function normalizeGitPath(rawPath) {
  return rawPath.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
}
function resolveCanonicalPath(targetPath) {
  const resolved = path.resolve(targetPath);
  try {
    return realpathSync(resolved);
  } catch {
    return resolved;
  }
}
function extractErrorDetails(error) {
  if (typeof error === "object" && error !== null) {
    const rec = error;
    const code = typeof rec.code === "string" || typeof rec.code === "number" ? rec.code : void 0;
    const exitCode = typeof rec.code === "number" ? rec.code : typeof rec.status === "number" ? rec.status : void 0;
    return {
      message: typeof rec.message === "string" ? rec.message : String(error),
      stderr: typeof rec.stderr === "string" ? rec.stderr : "",
      code,
      exitCode,
      killed: rec.killed === true,
      signal: typeof rec.signal === "string" ? rec.signal : null
    };
  }
  return {
    message: String(error),
    stderr: "",
    code: void 0,
    exitCode: void 0,
    killed: false,
    signal: null
  };
}
function checkGitEntryAtDir(dir) {
  try {
    lstatSync(path.join(dir, ".git"));
    return "present";
  } catch (error) {
    const code = error?.code;
    if (code === "ENOENT" || code === "ENOTDIR") {
      return "absent";
    }
    return "inaccessible";
  }
}
function inspectGitMetadataPresence(workspacePath) {
  const rawResolved = path.resolve(workspacePath);
  const rawCheck = checkGitEntryAtDir(rawResolved);
  if (rawCheck !== "absent") {
    return rawCheck;
  }
  let current = resolveCanonicalPath(workspacePath);
  while (true) {
    const check = checkGitEntryAtDir(current);
    if (check !== "absent") {
      return check;
    }
    const parent = path.dirname(current);
    if (parent === current) {
      return "absent";
    }
    current = parent;
  }
}
function isConfirmedNotGitRepoError(error, workspacePath) {
  const details = extractErrorDetails(error);
  if (details.killed || details.signal !== null || details.code === "ETIMEDOUT" || details.code === "ENOENT" || details.code === "EACCES" || details.code === "EPERM" || /timed?\s*out/i.test(details.message)) {
    return false;
  }
  if (details.exitCode !== 128) {
    return false;
  }
  const stderrOrMessage = details.stderr.trim() || details.message;
  const isGenericNotRepoDiscovery = /not a git repository\s*\(or any (?:of the parent directories|parent up to mount point)\b/i.test(stderrOrMessage);
  if (!isGenericNotRepoDiscovery) {
    return false;
  }
  return inspectGitMetadataPresence(workspacePath) === "absent";
}
function parseGitStatusPorcelain(output) {
  const changes = [];
  const seen = /* @__PURE__ */ new Set();
  if (output.includes("\0")) {
    const tokens = output.split("\0");
    for (let i = 0; i < tokens.length; i += 1) {
      const entry = tokens[i];
      if (!entry || entry.length < 4)
        continue;
      const statusCode = entry.slice(0, 2);
      const rawPath = entry.slice(3);
      if (!rawPath)
        continue;
      const isRenameOrCopy = statusCode[0] === "R" || statusCode[0] === "C" || statusCode[1] === "R" || statusCode[1] === "C";
      let renamedFrom;
      if (isRenameOrCopy && i + 1 < tokens.length) {
        const prevRaw = tokens[i + 1] ?? "";
        i += 1;
        const normalizedPrev = normalizeGitPath(prevRaw);
        if (normalizedPrev) {
          renamedFrom = normalizedPrev;
        }
      }
      const filePath = normalizeGitPath(rawPath);
      if (!filePath || seen.has(filePath))
        continue;
      seen.add(filePath);
      const indexStatus = statusCode[0] ?? " ";
      const untracked = statusCode === "??";
      const staged = !untracked && indexStatus !== " " && indexStatus !== "?";
      changes.push({
        filePath,
        ...renamedFrom ? { renamedFrom } : {},
        statusCode,
        added: 0,
        removed: 0,
        staged,
        untracked
      });
    }
    return changes;
  }
  for (const rawLine of output.split(/\r?\n/)) {
    if (rawLine.length < 4)
      continue;
    const statusCode = rawLine.slice(0, 2);
    let rawPath = rawLine.slice(3).trim();
    if (!rawPath)
      continue;
    let renamedFrom;
    const arrowIndex = rawPath.indexOf(" -> ");
    if (arrowIndex !== -1) {
      const oldPart = rawPath.slice(0, arrowIndex).trim();
      renamedFrom = normalizeRelativePath(oldPart.replace(/^"|"$/g, "")) || void 0;
      rawPath = rawPath.slice(arrowIndex + 4).trim();
    }
    if (rawPath.startsWith('"') && rawPath.endsWith('"') && rawPath.length >= 2) {
      rawPath = rawPath.slice(1, -1).replace(/\\"/g, '"');
    }
    const filePath = normalizeRelativePath(rawPath);
    if (!filePath || seen.has(filePath))
      continue;
    seen.add(filePath);
    const indexStatus = statusCode[0] ?? " ";
    const untracked = statusCode === "??";
    const staged = !untracked && indexStatus !== " " && indexStatus !== "?";
    changes.push({
      filePath,
      ...renamedFrom ? { renamedFrom } : {},
      statusCode,
      added: 0,
      removed: 0,
      staged,
      untracked
    });
  }
  return changes;
}
function parseGitDiffNumstat(output) {
  const map = /* @__PURE__ */ new Map();
  const record = (filePath, addedRaw, removedRaw) => {
    const normalized = normalizeGitPath(filePath);
    if (!normalized)
      return;
    const added = addedRaw === "-" ? 0 : Number.parseInt(addedRaw, 10) || 0;
    const removed = removedRaw === "-" ? 0 : Number.parseInt(removedRaw, 10) || 0;
    const prev = map.get(normalized);
    map.set(normalized, {
      added: (prev?.added ?? 0) + added,
      removed: (prev?.removed ?? 0) + removed
    });
  };
  if (output.includes("\0")) {
    const tokens = output.split("\0");
    for (let i = 0; i < tokens.length; i += 1) {
      const entry = tokens[i];
      if (!entry)
        continue;
      const parts = entry.split("	");
      if (parts.length < 3)
        continue;
      const addedRaw = parts[0] ?? "0";
      const removedRaw = parts[1] ?? "0";
      const filePart = parts.slice(2).join("	");
      if (filePart === "" && i + 2 < tokens.length) {
        const newPath = tokens[i + 2] ?? "";
        i += 2;
        if (newPath) {
          record(newPath, addedRaw, removedRaw);
        }
        continue;
      }
      if (filePart) {
        record(filePart, addedRaw, removedRaw);
      }
    }
    return map;
  }
  for (const rawLine of output.split(/\r?\n/)) {
    if (!rawLine.trim())
      continue;
    const parts = rawLine.split("	");
    if (parts.length < 3)
      continue;
    const addedRaw = parts[0] ?? "0";
    const removedRaw = parts[1] ?? "0";
    const filePart = parts.slice(2).join("	").trim();
    if (!filePart)
      continue;
    record(filePart, addedRaw, removedRaw);
  }
  return map;
}
async function scanWorkspaceGit(workspaceId, workspacePath, options) {
  const runner = options?.runner ?? defaultGitRunner;
  const timeoutMs = options?.timeoutMs ?? 2500;
  const scannedAt = options?.now ?? Date.now();
  if (!workspacePath || !existsSync(workspacePath)) {
    return {
      workspaceId,
      workspacePath,
      status: "error",
      isGitRepo: false,
      repoKey: null,
      worktreeKey: null,
      branch: null,
      dirtyFiles: [],
      modules: [],
      scannedAt,
      error: "\u76EE\u5F55\u4E0D\u5B58\u5728\u6216\u8DEF\u5F84\u4E3A\u7A7A"
    };
  }
  let commonDirRaw = "";
  try {
    const commonDirResult = await runner(["rev-parse", "--git-common-dir"], workspacePath, timeoutMs);
    commonDirRaw = commonDirResult.stdout.trim();
  } catch (error) {
    if (isConfirmedNotGitRepoError(error, workspacePath)) {
      return {
        workspaceId,
        workspacePath,
        status: "not-git",
        isGitRepo: false,
        repoKey: null,
        worktreeKey: null,
        branch: null,
        dirtyFiles: [],
        modules: [],
        scannedAt
      };
    }
    const details = extractErrorDetails(error);
    const metadataPresence = inspectGitMetadataPresence(workspacePath);
    const errorMessage = details.killed || details.code === "ETIMEDOUT" || /timed?\s*out/i.test(details.message) ? "Git \u4ED3\u5E93\u63A2\u6D4B\u8D85\u65F6" : metadataPresence !== "absent" ? `Git \u5143\u6570\u636E\u635F\u574F\u6216\u6682\u4E0D\u53EF\u7528\uFF1A${details.stderr.trim() || details.message}` : details.stderr.trim() || details.message;
    return {
      workspaceId,
      workspacePath,
      status: "error",
      isGitRepo: false,
      repoKey: null,
      worktreeKey: null,
      branch: null,
      dirtyFiles: [],
      modules: [],
      scannedAt,
      error: errorMessage
    };
  }
  const resolvedCommonDir = commonDirRaw ? path.resolve(workspacePath, commonDirRaw) : path.resolve(workspacePath);
  const repoKey = resolveCanonicalPath(resolvedCommonDir);
  let worktreeKey = resolveCanonicalPath(workspacePath);
  try {
    const topLevelResult = await runner(["rev-parse", "--show-toplevel"], workspacePath, timeoutMs);
    const topRaw = topLevelResult.stdout.trim();
    if (topRaw) {
      worktreeKey = resolveCanonicalPath(path.resolve(workspacePath, topRaw));
    }
  } catch (error) {
    const details = extractErrorDetails(error);
    if (details.killed || details.signal !== null || details.code === "ETIMEDOUT" || /timed?\s*out/i.test(details.message)) {
      return {
        workspaceId,
        workspacePath,
        status: "error",
        isGitRepo: true,
        repoKey,
        worktreeKey: null,
        branch: null,
        dirtyFiles: [],
        modules: [],
        scannedAt,
        error: "Git \u5DE5\u4F5C\u6811\u8DEF\u5F84\u63A2\u6D4B\u8D85\u65F6"
      };
    }
  }
  const [branchRes, statusRes, unstagedRes, stagedRes] = await Promise.allSettled([
    runner(["rev-parse", "--abbrev-ref", "HEAD"], workspacePath, timeoutMs),
    runner(["status", "--porcelain=v1", "-uall", "-z"], workspacePath, timeoutMs),
    runner(["diff", "--numstat", "-z"], workspacePath, timeoutMs),
    runner(["diff", "--cached", "--numstat", "-z"], workspacePath, timeoutMs)
  ]);
  if (statusRes.status !== "fulfilled") {
    const details = extractErrorDetails(statusRes.reason);
    const errMsg = details.killed || details.code === "ETIMEDOUT" || /timed?\s*out/i.test(details.message) ? "git status \u626B\u63CF\u8D85\u65F6" : `git status \u5931\u8D25\uFF1A${details.message}`;
    return {
      workspaceId,
      workspacePath,
      status: "error",
      isGitRepo: true,
      repoKey,
      worktreeKey,
      branch: branchRes.status === "fulfilled" ? branchRes.value.stdout.trim() || null : null,
      dirtyFiles: [],
      modules: [],
      scannedAt,
      error: errMsg
    };
  }
  const branch = branchRes.status === "fulfilled" ? branchRes.value.stdout.trim() || null : null;
  const dirtyFiles = parseGitStatusPorcelain(statusRes.value.stdout);
  const unstagedStats = unstagedRes.status === "fulfilled" ? parseGitDiffNumstat(unstagedRes.value.stdout) : /* @__PURE__ */ new Map();
  const stagedStats = stagedRes.status === "fulfilled" ? parseGitDiffNumstat(stagedRes.value.stdout) : /* @__PURE__ */ new Map();
  for (const file of dirtyFiles) {
    const u = unstagedStats.get(file.filePath);
    const s = stagedStats.get(file.filePath);
    file.added = (u?.added ?? 0) + (s?.added ?? 0);
    file.removed = (u?.removed ?? 0) + (s?.removed ?? 0);
  }
  const moduleSet = /* @__PURE__ */ new Set();
  for (const file of dirtyFiles) {
    const mod = deriveModulePath(file.filePath);
    if (mod)
      moduleSet.add(mod);
  }
  return {
    workspaceId,
    workspacePath,
    status: "ok",
    isGitRepo: true,
    repoKey,
    worktreeKey,
    branch,
    dirtyFiles,
    modules: Array.from(moduleSet).sort(),
    scannedAt
  };
}
function physicalWorktreeIdentity(ws) {
  if (ws.worktreeKey)
    return ws.worktreeKey;
  if (ws.path)
    return resolveCanonicalPath(ws.path);
  return `ws:${ws.id}`;
}
function detectWorktreeConflicts(workspaces, agents, existingConflicts = [], now = Date.now(), cursors = []) {
  const previousById = /* @__PURE__ */ new Map();
  for (const conflict of existingConflicts) {
    previousById.set(conflict.id, conflict);
  }
  const cursorByAgent = /* @__PURE__ */ new Map();
  for (const cursor of cursors) {
    cursorByAgent.set(cursor.agentId, cursor);
  }
  const byRepo = /* @__PURE__ */ new Map();
  for (const ws of workspaces) {
    if (!ws.isGitRepo || !ws.repoKey)
      continue;
    const list = byRepo.get(ws.repoKey) ?? [];
    list.push(ws);
    byRepo.set(ws.repoKey, list);
  }
  const agentsByWorkspace = /* @__PURE__ */ new Map();
  for (const agent of agents) {
    if (!agent.workspaceId || agent.state === "disconnected")
      continue;
    const list = agentsByWorkspace.get(agent.workspaceId) ?? [];
    list.push(agent);
    agentsByWorkspace.set(agent.workspaceId, list);
  }
  const conflicts = [];
  for (const [repoKey, repoWorkspaces] of byRepo.entries()) {
    if (repoWorkspaces.length < 2)
      continue;
    const fileToPhysicalWorktrees = /* @__PURE__ */ new Map();
    for (const ws of repoWorkspaces) {
      const physicalKey = physicalWorktreeIdentity(ws);
      const uniqueFiles = /* @__PURE__ */ new Set();
      for (const f of ws.dirtyFiles) {
        const fp = normalizeGitPath(f.filePath);
        if (fp)
          uniqueFiles.add(fp);
        if (f.renamedFrom) {
          const rf = normalizeGitPath(f.renamedFrom);
          if (rf)
            uniqueFiles.add(rf);
        }
      }
      for (const filePath of uniqueFiles) {
        const physMap = fileToPhysicalWorktrees.get(filePath) ?? /* @__PURE__ */ new Map();
        const wsList = physMap.get(physicalKey) ?? [];
        wsList.push(ws);
        physMap.set(physicalKey, wsList);
        fileToPhysicalWorktrees.set(filePath, physMap);
      }
    }
    for (const [filePath, physMap] of fileToPhysicalWorktrees.entries()) {
      if (physMap.size < 2)
        continue;
      const participants = [];
      let hasActiveWorkingAgent = false;
      for (const wsGroup of physMap.values()) {
        const representativeWs = wsGroup[0];
        if (!representativeWs)
          continue;
        const groupAgents = [];
        for (const ws of wsGroup) {
          const list = agentsByWorkspace.get(ws.id);
          if (list)
            groupAgents.push(...list);
        }
        const isAgentActive = (a) => a.state === "working" || a.state === "waiting" || a.state === "blocked";
        if (groupAgents.some(isAgentActive)) {
          hasActiveWorkingAgent = true;
        }
        const matchedCursorAgents = groupAgents.filter((agent) => {
          const cursorPath = cursorByAgent.get(agent.id)?.filePath;
          return cursorPath ? normalizeGitPath(cursorPath) === filePath : false;
        });
        const attributedAgents = matchedCursorAgents.length > 0 ? matchedCursorAgents : groupAgents.length === 1 ? groupAgents : [];
        if (attributedAgents.length === 0) {
          participants.push({
            agentId: `worktree:${representativeWs.id}`,
            agentName: representativeWs.branch ?? representativeWs.name,
            workspaceId: representativeWs.id,
            workspaceName: representativeWs.name,
            branch: representativeWs.branch
          });
        } else {
          for (const agent of attributedAgents) {
            const agentWs = wsGroup.find((w) => w.id === agent.workspaceId) ?? representativeWs;
            participants.push({
              agentId: agent.id,
              agentName: agent.name,
              workspaceId: agentWs.id,
              workspaceName: agentWs.name,
              branch: agentWs.branch
            });
          }
        }
      }
      const conflictId = `${repoKey}::${filePath}`;
      const existing = previousById.get(conflictId);
      conflicts.push({
        id: conflictId,
        repoKey,
        filePath,
        severity: hasActiveWorkingAgent ? "critical" : "warning",
        participants,
        detectedAt: existing?.detectedAt ?? now,
        lastSeenAt: now
      });
    }
  }
  return conflicts.sort((a, b) => a.filePath.localeCompare(b.filePath));
}
var GitScanAdapter = class {
  intervalMs;
  timeoutMs;
  runner;
  getWorkspaces;
  onScanResults;
  onError;
  timer = null;
  inFlight = false;
  stopped = false;
  scanGeneration = 0;
  constructor(options) {
    this.intervalMs = options.intervalMs ?? 2e3;
    this.timeoutMs = options.timeoutMs ?? 2500;
    this.runner = options.runner ?? defaultGitRunner;
    this.getWorkspaces = options.getWorkspaces;
    this.onScanResults = options.onScanResults;
    this.onError = options.onError;
  }
  async scanOnce(now = Date.now()) {
    if (this.inFlight || this.stopped)
      return [];
    this.inFlight = true;
    const gen = ++this.scanGeneration;
    try {
      const targets = this.getWorkspaces().filter((ws) => Boolean(ws.path) && (ws.hostId === null || ws.hostId === "local"));
      if (targets.length === 0) {
        if (!this.stopped && gen === this.scanGeneration) {
          this.onScanResults([], gen);
        }
        return [];
      }
      const results = await Promise.all(targets.map((ws) => scanWorkspaceGit(ws.id, ws.path, {
        runner: this.runner,
        timeoutMs: this.timeoutMs,
        now
      })));
      if (this.stopped || gen !== this.scanGeneration) {
        return [];
      }
      this.onScanResults(results, gen);
      return results;
    } catch (error) {
      if (!this.stopped && gen === this.scanGeneration) {
        this.onError?.(error instanceof Error ? error : new Error(String(error)));
      }
      return [];
    } finally {
      this.inFlight = false;
    }
  }
  start() {
    if (this.timer)
      return;
    this.stopped = false;
    void this.scanOnce();
    this.timer = setInterval(() => {
      void this.scanOnce();
    }, this.intervalMs);
    this.timer.unref?.();
  }
  stop() {
    this.stopped = true;
    this.scanGeneration += 1;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
};

// ../bridge/dist/state/collab-state-machine.js
function normalizePathForPrefixMatch(rawPath) {
  const trimmed = rawPath.trim().replace(/\\/g, "/");
  if (!trimmed)
    return "";
  const normalized = path2.posix.normalize(trimmed);
  if (normalized === "/")
    return "/";
  return normalized.replace(/\/+$/, "");
}
function extractRawFilePathFromToolInput(rawInput) {
  if (!rawInput)
    return null;
  if (typeof rawInput === "string") {
    const trimmed = rawInput.trim();
    if (!trimmed)
      return null;
    try {
      const parsed = JSON.parse(trimmed);
      return extractRawFilePathFromToolInput(parsed);
    } catch {
      return trimmed;
    }
  }
  if (typeof rawInput === "object") {
    const record = rawInput;
    const candidateKeys = [
      "file_path",
      "filePath",
      "path",
      "Path",
      "target_file",
      "TargetFile",
      "file",
      "filename",
      "filepath"
    ];
    for (const key of candidateKeys) {
      const value = record[key];
      if (typeof value === "string" && value.trim()) {
        return value.trim();
      }
    }
  }
  return null;
}
var CollabStateMachine = class {
  mode;
  bootId;
  agentTimeoutMs;
  disconnectedTtlMs;
  maxDisconnectedAgents;
  handoffTtlMs;
  maxActivities;
  version = 1;
  seq = 0;
  realtimeEventSeq = 0;
  lastUpdatedAt;
  lastGitScanGeneration = 0;
  projects = /* @__PURE__ */ new Map();
  workspaces = /* @__PURE__ */ new Map();
  workspaceAliases = /* @__PURE__ */ new Map();
  authoritativeWorkspaceAgents = /* @__PURE__ */ new Set();
  agents = /* @__PURE__ */ new Map();
  cursors = /* @__PURE__ */ new Map();
  lastRealtimeSeqByAgent = /* @__PURE__ */ new Map();
  lastStatusReceivedAtByAgent = /* @__PURE__ */ new Map();
  conflicts = [];
  gateReasons = /* @__PURE__ */ new Map();
  unboundGates = [];
  handoffs = [];
  activities = [];
  sourceHealth = {
    hostApi: { status: "idle", lastSuccessAt: null, lastError: null },
    cli: { status: "idle", lastSuccessAt: null, lastError: null },
    gitScan: { status: "idle", lastSuccessAt: null, lastError: null }
  };
  listeners = /* @__PURE__ */ new Set();
  constructor(options) {
    this.mode = options?.mode ?? "watch";
    this.bootId = randomUUID();
    this.agentTimeoutMs = options?.agentTimeoutMs ?? 45e3;
    this.disconnectedTtlMs = options?.disconnectedTtlMs ?? 10 * 6e4;
    this.maxDisconnectedAgents = options?.maxDisconnectedAgents ?? 50;
    this.handoffTtlMs = options?.handoffTtlMs ?? 8e3;
    this.maxActivities = options?.maxActivities ?? 80;
    this.lastUpdatedAt = Date.now();
  }
  subscribe(listener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  /**
   * Monotonic counter incremented on every real-time status or tool hook event.
   * Adapters capture this before async polls and pass it back as `pollStartSeq`
   * so stale in-flight polls can never overwrite newer real-time events.
   */
  getRealtimeEventSeq() {
    return this.realtimeEventSeq;
  }
  /**
   * Maps a raw Orca workspace/worktree ID to its canonical `workspace.list` ID (e.g. `identity:...`).
   * Authoritative mappings (default) always supersede prior inferred or stale aliases;
   * inferred mappings never overwrite an existing valid authoritative alias.
   */
  registerWorkspaceAlias(rawWorkspaceId, canonicalWorkspaceId, options) {
    const raw = rawWorkspaceId.trim();
    const canonical = canonicalWorkspaceId.trim();
    if (!raw || !canonical || raw === canonical)
      return;
    const authoritative = options?.authoritative ?? true;
    const existing = this.workspaceAliases.get(raw);
    if (!authoritative && existing?.authoritative && this.workspaces.has(existing.canonicalId)) {
      return;
    }
    this.workspaceAliases.set(raw, { canonicalId: canonical, authoritative });
  }
  getAuthoritativeWorkspaceAlias(rawId) {
    const entry = this.workspaceAliases.get(rawId);
    if (entry && entry.authoritative && this.workspaces.has(entry.canonicalId)) {
      return entry.canonicalId;
    }
    return null;
  }
  getInferredWorkspaceAlias(rawId) {
    const entry = this.workspaceAliases.get(rawId);
    if (entry && !entry.authoritative && this.workspaces.has(entry.canonicalId)) {
      return entry.canonicalId;
    }
    return null;
  }
  resolveWorkspaceId(rawId, fallbackKnownId) {
    if (rawId) {
      if (this.workspaces.has(rawId))
        return rawId;
      const entry = this.workspaceAliases.get(rawId);
      if (entry && entry.authoritative && this.workspaces.has(entry.canonicalId)) {
        return entry.canonicalId;
      }
      if (fallbackKnownId && this.workspaces.has(fallbackKnownId)) {
        return fallbackKnownId;
      }
      if (entry && this.workspaces.has(entry.canonicalId)) {
        return entry.canonicalId;
      }
      return entry?.canonicalId ?? rawId;
    }
    return fallbackKnownId ?? null;
  }
  findWorkspaceByFilePath(rawInput) {
    const rawFilePath = extractRawFilePathFromToolInput(rawInput);
    if (!rawFilePath)
      return void 0;
    const normalizedInput = normalizePathForPrefixMatch(rawFilePath);
    if (!normalizedInput)
      return void 0;
    const sortedWorkspaces = Array.from(this.workspaces.values()).map((ws) => ({
      ws,
      root: normalizePathForPrefixMatch(ws.path)
    })).filter((entry) => entry.root.length > 0).sort((a, b) => b.root.length - a.root.length);
    for (const { ws, root } of sortedWorkspaces) {
      if (normalizedInput === root || (root === "/" ? normalizedInput.startsWith("/") : normalizedInput.startsWith(`${root}/`))) {
        return ws;
      }
    }
    return void 0;
  }
  findExistingAgent(identity) {
    if (identity.id) {
      const direct = this.agents.get(identity.id);
      if (direct)
        return direct;
    }
    if (identity.terminalId) {
      for (const a of this.agents.values()) {
        if (a.terminalId && a.terminalId === identity.terminalId) {
          return a;
        }
      }
    }
    if (identity.paneKey) {
      for (const a of this.agents.values()) {
        if (a.paneKey && a.paneKey === identity.paneKey) {
          return a;
        }
      }
    }
    return void 0;
  }
  rekeyAgent(oldId, newId) {
    if (oldId === newId)
      return;
    const oldAgent = this.agents.get(oldId);
    if (oldAgent) {
      this.agents.delete(oldId);
      this.agents.set(newId, { ...oldAgent, id: newId });
    }
    const oldCursor = this.cursors.get(oldId);
    if (oldCursor) {
      this.cursors.delete(oldId);
      if (!this.cursors.has(newId)) {
        this.cursors.set(newId, { ...oldCursor, agentId: newId });
      }
    }
    const oldGate = this.gateReasons.get(oldId);
    if (oldGate !== void 0) {
      this.gateReasons.delete(oldId);
      if (!this.gateReasons.has(newId)) {
        this.gateReasons.set(newId, oldGate);
      }
    }
    const oldSeq = this.lastRealtimeSeqByAgent.get(oldId);
    if (oldSeq !== void 0) {
      this.lastRealtimeSeqByAgent.delete(oldId);
      const prevNew = this.lastRealtimeSeqByAgent.get(newId) ?? 0;
      this.lastRealtimeSeqByAgent.set(newId, Math.max(prevNew, oldSeq));
    }
    const oldStatusAt = this.lastStatusReceivedAtByAgent.get(oldId);
    if (oldStatusAt !== void 0) {
      this.lastStatusReceivedAtByAgent.delete(oldId);
      const prevNewAt = this.lastStatusReceivedAtByAgent.get(newId) ?? 0;
      this.lastStatusReceivedAtByAgent.set(newId, Math.max(prevNewAt, oldStatusAt));
    }
    if (this.authoritativeWorkspaceAgents.has(oldId)) {
      this.authoritativeWorkspaceAgents.delete(oldId);
      this.authoritativeWorkspaceAgents.add(newId);
    }
  }
  pruneDisconnectedAgents(now) {
    let removed = false;
    const disconnected = [];
    for (const agent of this.agents.values()) {
      if (agent.state !== "disconnected")
        continue;
      if (now - agent.stateStartedAt > this.disconnectedTtlMs) {
        this.agents.delete(agent.id);
        this.cursors.delete(agent.id);
        this.gateReasons.delete(agent.id);
        this.lastRealtimeSeqByAgent.delete(agent.id);
        this.lastStatusReceivedAtByAgent.delete(agent.id);
        this.authoritativeWorkspaceAgents.delete(agent.id);
        removed = true;
      } else {
        disconnected.push(agent);
      }
    }
    if (disconnected.length > this.maxDisconnectedAgents) {
      disconnected.sort((a, b) => a.stateStartedAt - b.stateStartedAt);
      const excess = disconnected.length - this.maxDisconnectedAgents;
      for (let i = 0; i < excess; i += 1) {
        const victim = disconnected[i];
        if (!victim)
          continue;
        this.agents.delete(victim.id);
        this.cursors.delete(victim.id);
        this.gateReasons.delete(victim.id);
        this.lastRealtimeSeqByAgent.delete(victim.id);
        this.lastStatusReceivedAtByAgent.delete(victim.id);
        this.authoritativeWorkspaceAgents.delete(victim.id);
        removed = true;
      }
    }
    return removed;
  }
  emit(now) {
    this.version += 1;
    this.lastUpdatedAt = now;
    this.pruneHandoffs(now);
    const snapshot = this.getSnapshot(now);
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch {
      }
    }
    return snapshot;
  }
  pushActivity(kind, message, now, meta) {
    this.seq += 1;
    this.activities.unshift({
      id: `act-${this.seq}`,
      timestamp: now,
      kind,
      agentId: meta?.agentId,
      workspaceId: meta?.workspaceId,
      message
    });
    if (this.activities.length > this.maxActivities) {
      this.activities.length = this.maxActivities;
    }
  }
  pruneHandoffs(now) {
    if (this.handoffs.length === 0)
      return;
    this.handoffs = this.handoffs.filter((h) => now - h.createdAt <= this.handoffTtlMs);
  }
  setAdapterHealth(source, status, now = Date.now(), error) {
    const prev = this.sourceHealth[source];
    const next = {
      status,
      lastSuccessAt: status === "connected" ? now : prev.lastSuccessAt,
      lastError: status === "connected" ? null : error ?? prev.lastError
    };
    const changed = prev.status !== next.status || prev.lastError !== next.lastError || status === "connected" && prev.lastSuccessAt === null;
    this.sourceHealth[source] = next;
    if (changed) {
      this.emit(now);
    }
  }
  /**
   * Resets all dynamic runtime state (used when restarting demo script cleanly).
   */
  reset(now = Date.now()) {
    this.projects.clear();
    this.workspaces.clear();
    this.workspaceAliases.clear();
    this.authoritativeWorkspaceAgents.clear();
    this.agents.clear();
    this.cursors.clear();
    this.lastRealtimeSeqByAgent.clear();
    this.lastStatusReceivedAtByAgent.clear();
    this.conflicts = [];
    this.gateReasons.clear();
    this.unboundGates = [];
    this.handoffs = [];
    this.activities = [];
    this.lastGitScanGeneration = 0;
    return this.emit(now);
  }
  /**
   * Ingests projects and workspaces, preserving Git scan enrichment on matching workspace IDs/paths.
   */
  ingestProjectsAndWorkspaces(projects, workspaces, now = Date.now()) {
    this.projects.clear();
    for (const p of projects) {
      this.projects.set(p.id, { ...p });
    }
    const nextWorkspaces = /* @__PURE__ */ new Map();
    for (const ws of workspaces) {
      const prev = this.workspaces.get(ws.id);
      const samePath = prev && prev.path === ws.path;
      nextWorkspaces.set(ws.id, {
        ...ws,
        repoKey: ws.repoKey ?? (samePath ? prev.repoKey : null),
        worktreeKey: ws.worktreeKey ?? (samePath ? prev.worktreeKey ?? null : null),
        isGitRepo: ws.isGitRepo || (samePath ? prev.isGitRepo : false),
        dirtyFiles: ws.dirtyFiles.length > 0 ? ws.dirtyFiles : samePath ? prev.dirtyFiles : [],
        modules: ws.modules.length > 0 ? ws.modules : samePath ? prev.modules : [],
        testStatus: ws.testStatus !== "unknown" ? ws.testStatus : samePath ? prev.testStatus : "unknown",
        scanStale: ws.scanStale ?? (samePath ? prev.scanStale : false),
        lastScanError: ws.lastScanError ?? (samePath ? prev.lastScanError : null)
      });
    }
    this.workspaces = nextWorkspaces;
    for (const [rawId, entry] of this.workspaceAliases.entries()) {
      if (!this.workspaces.has(entry.canonicalId)) {
        this.workspaceAliases.delete(rawId);
      }
    }
    this.recomputeConflicts(now);
    return this.emit(now);
  }
  /**
   * Upserts agents (e.g. from Host API or CLI poll) and keeps cursors synchronized.
   * Respects poll freshness (`pollStartedAt`) so delayed poll responses never clobber newer
   * real-time events, and preserves agents in workspaces whose individual read failed.
   */
  ingestAgents(incoming, now = Date.now(), options) {
    const incomingIds = /* @__PURE__ */ new Set();
    const pollStartSeq = options?.pollStartSeq;
    for (const rawAgent of incoming) {
      const directPrev = this.agents.get(rawAgent.id);
      if (!directPrev) {
        const matched = this.findExistingAgent({
          terminalId: rawAgent.terminalId,
          paneKey: rawAgent.paneKey
        });
        if (matched && matched.id !== rawAgent.id && !incomingIds.has(matched.id) && (matched.id === rawAgent.terminalId || matched.id === rawAgent.paneKey || matched.workspaceId === rawAgent.workspaceId)) {
          this.rekeyAgent(matched.id, rawAgent.id);
        }
      }
      const prev = this.agents.get(rawAgent.id);
      const resolvedWorkspaceId = this.resolveWorkspaceId(rawAgent.workspaceId, prev?.workspaceId ?? null);
      const ws = resolvedWorkspaceId ? this.workspaces.get(resolvedWorkspaceId) : void 0;
      const agent = {
        ...rawAgent,
        workspaceId: resolvedWorkspaceId,
        projectId: ws?.projectId ?? rawAgent.projectId ?? prev?.projectId ?? null,
        terminalId: rawAgent.terminalId ?? prev?.terminalId ?? null,
        paneKey: rawAgent.paneKey ?? prev?.paneKey ?? null,
        taskId: rawAgent.taskId ?? prev?.taskId ?? null
      };
      incomingIds.add(agent.id);
      const agentRealtimeSeq = this.lastRealtimeSeqByAgent.get(agent.id) ?? 0;
      const isStaleComparedToRealtime = prev !== void 0 && pollStartSeq !== void 0 && agentRealtimeSeq > pollStartSeq;
      if (isStaleComparedToRealtime) {
        const preservedWorkspaceId = prev.workspaceId && this.workspaces.has(prev.workspaceId) ? prev.workspaceId : agent.workspaceId;
        const mergedStaleSafe = {
          ...prev,
          name: prev.name || agent.name,
          terminalId: prev.terminalId ?? agent.terminalId,
          paneKey: prev.paneKey ?? agent.paneKey,
          taskId: prev.taskId ?? agent.taskId,
          taskTitle: prev.taskTitle ?? agent.taskTitle,
          workspaceId: preservedWorkspaceId,
          projectId: (preservedWorkspaceId ? this.workspaces.get(preservedWorkspaceId)?.projectId : null) ?? prev.projectId ?? agent.projectId,
          lastSeenAt: Math.max(prev.lastSeenAt, now)
        };
        this.agents.set(agent.id, mergedStaleSafe);
        const existingCursor2 = this.cursors.get(agent.id);
        if (existingCursor2 && preservedWorkspaceId && existingCursor2.workspaceId !== preservedWorkspaceId) {
          existingCursor2.workspaceId = preservedWorkspaceId;
        }
        continue;
      }
      const merged = {
        ...agent,
        color: prev?.color ?? agent.color,
        stateStartedAt: prev && prev.state === agent.state ? prev.stateStartedAt : agent.stateStartedAt || now,
        lastSeenAt: Math.max(prev?.lastSeenAt ?? 0, now),
        testStatus: agent.testStatus !== "unknown" ? agent.testStatus : prev?.testStatus ?? "unknown"
      };
      this.agents.set(agent.id, merged);
      if (merged.workspaceId && this.workspaces.has(merged.workspaceId)) {
        this.authoritativeWorkspaceAgents.add(agent.id);
      }
      if (!prev) {
        this.pushActivity("agent", `${merged.name} \u5DF2\u4E0A\u7EBF\uFF08${merged.modelBadge}\uFF09`, now, {
          agentId: merged.id,
          workspaceId: merged.workspaceId ?? void 0
        });
      } else if (prev.state !== merged.state) {
        if (merged.state === "waiting" || merged.state === "blocked") {
          this.pushActivity("gate", `${merged.name} \u4E3E\u624B\u7B49\u5F85\u62CD\u677F`, now, {
            agentId: merged.id,
            workspaceId: merged.workspaceId ?? void 0
          });
        } else if (merged.state === "done") {
          this.pushActivity("agent", `${merged.name} \u5DF2\u5B8C\u6210\u5F53\u524D\u4EFB\u52A1`, now, {
            agentId: merged.id,
            workspaceId: merged.workspaceId ?? void 0
          });
        } else if (prev.state === "disconnected" && merged.state === "working") {
          this.pushActivity("system", `${merged.name} \u5DF2\u91CD\u65B0\u8FDE\u7EBF\u6062\u590D\u5DE5\u4F5C`, now, {
            agentId: merged.id,
            workspaceId: merged.workspaceId ?? void 0
          });
        }
      }
      if (merged.state !== "waiting" && merged.state !== "blocked") {
        this.gateReasons.delete(merged.id);
      }
      const existingCursor = this.cursors.get(agent.id);
      if (!existingCursor) {
        this.cursors.set(agent.id, {
          agentId: agent.id,
          workspaceId: merged.workspaceId,
          modulePath: null,
          filePath: null,
          lineDelta: null,
          actionLabel: formatDefaultStateLabel(merged.state),
          toolName: null,
          updatedAt: now
        });
      } else {
        existingCursor.workspaceId = merged.workspaceId;
        if (prev && prev.state !== merged.state && merged.state !== "working") {
          existingCursor.actionLabel = formatDefaultStateLabel(merged.state);
          existingCursor.updatedAt = now;
        }
      }
    }
    if (options?.cursors) {
      for (const cursor of options.cursors) {
        const agent = this.agents.get(cursor.agentId);
        this.cursors.set(cursor.agentId, {
          ...cursor,
          workspaceId: agent?.workspaceId ?? this.resolveWorkspaceId(cursor.workspaceId)
        });
      }
    }
    if (options?.gateNotesByAgent) {
      for (const [key, note] of options.gateNotesByAgent.entries()) {
        for (const agent of this.agents.values()) {
          if (agent.id === key || agent.terminalId === key || agent.paneKey === key || agent.taskId && agent.taskId === key) {
            this.gateReasons.set(agent.id, note);
          }
        }
      }
    }
    if (options?.unboundGates !== void 0) {
      this.unboundGates = options.unboundGates.map((g) => ({ ...g }));
    }
    if (options?.replaceMissing) {
      const preserveWs = options.preserveWorkspaceIds;
      for (const [id, existing] of this.agents.entries()) {
        if (incomingIds.has(id) || existing.state === "disconnected")
          continue;
        if (preserveWs && existing.workspaceId && preserveWs.has(existing.workspaceId)) {
          continue;
        }
        const agentRealtimeSeq = this.lastRealtimeSeqByAgent.get(id) ?? 0;
        if (pollStartSeq !== void 0 && agentRealtimeSeq > pollStartSeq) {
          continue;
        }
        this.agents.set(id, {
          ...existing,
          state: "disconnected",
          stateStartedAt: now
        });
        this.gateReasons.delete(id);
        const cursor = this.cursors.get(id);
        if (cursor) {
          cursor.actionLabel = formatDefaultStateLabel("disconnected");
          cursor.updatedAt = now;
        }
      }
    }
    this.pruneDisconnectedAgents(now);
    this.recomputeConflicts(now);
    return this.emit(now);
  }
  /**
   * Handles real-time `agent.status.changed` event from Host API or simulation.
   */
  applyAgentStatusChanged(event, now = Date.now()) {
    const prev = this.findExistingAgent({
      id: event.id,
      terminalId: event.terminalId,
      paneKey: event.paneKey
    });
    const resolvedId = prev?.id ?? event.id;
    const prevStatusAt = this.lastStatusReceivedAtByAgent.get(resolvedId);
    if (prev && prevStatusAt !== void 0 && now < prevStatusAt) {
      return this.getSnapshot(this.lastUpdatedAt);
    }
    const kind = event.agentKind ?? prev?.agentKind ?? "agent";
    const name = event.name ?? prev?.name ?? `${formatModelBadge(kind)} \u540C\u4E8B`;
    const directOrAuthEventWs = event.workspaceId && this.workspaces.has(event.workspaceId) ? event.workspaceId : event.workspaceId ? this.getAuthoritativeWorkspaceAlias(event.workspaceId) : null;
    const workspaceId = this.resolveWorkspaceId(event.workspaceId, prev?.workspaceId ?? null);
    const ws = workspaceId ? this.workspaces.get(workspaceId) : void 0;
    if (event.workspaceId && prev?.workspaceId && this.workspaces.has(prev.workspaceId) && !this.workspaces.has(event.workspaceId) && !this.getAuthoritativeWorkspaceAlias(event.workspaceId)) {
      this.registerWorkspaceAlias(event.workspaceId, prev.workspaceId, {
        authoritative: this.authoritativeWorkspaceAgents.has(resolvedId)
      });
    }
    if (directOrAuthEventWs) {
      this.authoritativeWorkspaceAgents.add(resolvedId);
    }
    const next = {
      id: resolvedId,
      name,
      agentKind: kind,
      modelBadge: prev?.modelBadge ?? formatModelBadge(kind),
      color: prev?.color ?? pickAgentColor(resolvedId, kind),
      avatarLabel: prev?.avatarLabel ?? makeAvatarLabel(name),
      state: event.state,
      workspaceId,
      projectId: ws?.projectId ?? prev?.projectId ?? null,
      terminalId: event.terminalId ?? prev?.terminalId ?? null,
      paneKey: event.paneKey ?? prev?.paneKey ?? null,
      parentAgentId: prev?.parentAgentId ?? null,
      taskId: prev?.taskId ?? null,
      taskTitle: event.taskTitle ?? prev?.taskTitle ?? null,
      stateStartedAt: prev && prev.state === event.state ? prev.stateStartedAt : event.stateStartedAt ?? now,
      lastSeenAt: now,
      testStatus: prev?.testStatus ?? "unknown"
    };
    this.agents.set(resolvedId, next);
    this.realtimeEventSeq += 1;
    this.lastRealtimeSeqByAgent.set(resolvedId, this.realtimeEventSeq);
    this.lastStatusReceivedAtByAgent.set(resolvedId, now);
    if (event.state === "waiting" || event.state === "blocked") {
      const reason = event.reason ?? this.gateReasons.get(resolvedId) ?? formatDefaultStateLabel(event.state);
      this.gateReasons.set(resolvedId, reason);
      if (!prev || prev.state !== "waiting" && prev.state !== "blocked") {
        this.pushActivity("gate", `${next.name}\uFF1A${reason}`, now, {
          agentId: next.id,
          workspaceId: workspaceId ?? void 0
        });
      }
    } else {
      this.gateReasons.delete(resolvedId);
    }
    const prevCursor = this.cursors.get(resolvedId);
    this.cursors.set(resolvedId, {
      agentId: resolvedId,
      workspaceId,
      modulePath: prevCursor?.modulePath ?? null,
      filePath: prevCursor?.filePath ?? null,
      lineDelta: prevCursor?.lineDelta ?? null,
      actionLabel: event.state === "waiting" || event.state === "blocked" ? event.reason ?? formatDefaultStateLabel(event.state) : prevCursor?.actionLabel && event.state === "working" ? prevCursor.actionLabel : formatDefaultStateLabel(event.state),
      toolName: prevCursor?.toolName ?? null,
      updatedAt: now
    });
    this.recomputeConflicts(now);
    return this.emit(now);
  }
  /**
   * Handles real-time `agent.tool.before` / `agent.tool.after` hooks to glide cursors
   * smoothly onto the target file/module card with live Chinese action bubbles.
   * Preserves canonical `workspace.list` IDs even when tool hooks deliver raw worktree IDs.
   */
  applyToolHook(phase, event, now = Date.now()) {
    const directEventWs = event.workspaceId && this.workspaces.has(event.workspaceId) ? event.workspaceId : null;
    const authAliasEventWs = !directEventWs && event.workspaceId ? this.getAuthoritativeWorkspaceAlias(event.workspaceId) : null;
    const authoritativeEventWs = directEventWs ?? authAliasEventWs;
    const pathMatchedWs = this.findWorkspaceByFilePath(event.input);
    const inferredAliasEventWs = !authoritativeEventWs && event.workspaceId ? this.getInferredWorkspaceAlias(event.workspaceId) : null;
    let matchedAgent = this.findExistingAgent({
      id: event.agentId,
      terminalId: event.terminalId
    });
    const lookupWsId = authoritativeEventWs ?? pathMatchedWs?.id ?? inferredAliasEventWs;
    if (!matchedAgent && lookupWsId) {
      for (const a of this.agents.values()) {
        if (a.workspaceId === lookupWsId && a.agentKind.toLowerCase() === event.agent.toLowerCase() && (!event.terminalId || !a.terminalId || a.terminalId === event.terminalId)) {
          matchedAgent = a;
          break;
        }
      }
    }
    const matchedAgentWs = matchedAgent?.workspaceId && this.workspaces.has(matchedAgent.workspaceId) ? matchedAgent.workspaceId : null;
    const matchedAgentWsIsAuthoritative = matchedAgent !== void 0 && matchedAgentWs !== null && this.authoritativeWorkspaceAgents.has(matchedAgent.id);
    let workspaceId = null;
    if (authoritativeEventWs) {
      workspaceId = authoritativeEventWs;
    } else if (matchedAgentWsIsAuthoritative && matchedAgentWs) {
      if (event.workspaceId) {
        this.registerWorkspaceAlias(event.workspaceId, matchedAgentWs, { authoritative: true });
      }
      workspaceId = matchedAgentWs;
    } else if (pathMatchedWs) {
      if (event.workspaceId) {
        this.registerWorkspaceAlias(event.workspaceId, pathMatchedWs.id, { authoritative: false });
      }
      workspaceId = pathMatchedWs.id;
    } else if (matchedAgentWs) {
      if (event.workspaceId) {
        this.registerWorkspaceAlias(event.workspaceId, matchedAgentWs, { authoritative: false });
      }
      workspaceId = matchedAgentWs;
    } else {
      workspaceId = inferredAliasEventWs ?? matchedAgent?.workspaceId ?? event.workspaceId ?? null;
    }
    const agentId = matchedAgent?.id ?? event.agentId ?? event.terminalId ?? `${workspaceId ?? "global"}:${event.agent}`;
    if (authoritativeEventWs) {
      this.authoritativeWorkspaceAgents.add(agentId);
    }
    const ws = workspaceId ? this.workspaces.get(workspaceId) : void 0;
    if (!matchedAgent) {
      const displayName = `${formatModelBadge(event.agent)} \u540C\u4E8B`;
      matchedAgent = {
        id: agentId,
        name: displayName,
        agentKind: event.agent,
        modelBadge: formatModelBadge(event.agent),
        color: pickAgentColor(agentId, event.agent),
        avatarLabel: makeAvatarLabel(displayName),
        state: "working",
        workspaceId,
        projectId: ws?.projectId ?? null,
        terminalId: event.terminalId,
        paneKey: null,
        parentAgentId: null,
        taskId: null,
        taskTitle: null,
        stateStartedAt: now,
        lastSeenAt: now,
        testStatus: "unknown"
      };
    } else {
      matchedAgent = {
        ...matchedAgent,
        state: matchedAgent.state === "disconnected" ? "working" : matchedAgent.state,
        workspaceId: workspaceId ?? matchedAgent.workspaceId,
        projectId: ws?.projectId ?? matchedAgent.projectId,
        terminalId: matchedAgent.terminalId ?? event.terminalId,
        lastSeenAt: now
      };
    }
    this.agents.set(agentId, matchedAgent);
    this.realtimeEventSeq += 1;
    this.lastRealtimeSeqByAgent.set(agentId, this.realtimeEventSeq);
    const extractedPath = extractFilePathFromToolInput(event.input, ws?.path);
    const prevCursor = this.cursors.get(agentId);
    const filePath = extractedPath ?? prevCursor?.filePath ?? null;
    const modulePath = deriveModulePath(filePath) ?? prevCursor?.modulePath ?? null;
    let lineDelta = event.lineDelta ?? null;
    if (!lineDelta && ws && filePath) {
      const dirty = ws.dirtyFiles.find((f) => f.filePath === filePath);
      if (dirty && (dirty.added > 0 || dirty.removed > 0)) {
        lineDelta = { added: dirty.added, removed: dirty.removed };
      }
    }
    const actionLabel = formatChineseToolAction(event.tool, filePath, lineDelta);
    this.cursors.set(agentId, {
      agentId,
      workspaceId: matchedAgent.workspaceId,
      modulePath,
      filePath,
      lineDelta,
      actionLabel,
      toolName: event.tool,
      updatedAt: now
    });
    if (phase === "before" && filePath) {
      this.pushActivity("file", `${matchedAgent.name} ${actionLabel}`, now, {
        agentId,
        workspaceId: matchedAgent.workspaceId ?? void 0
      });
    }
    this.recomputeConflicts(now);
    return this.emit(now);
  }
  /**
   * Registers a subagent spawned by a parent agent and emits a live handoff pulse arc.
   */
  applySubagentSpawn(input, now = Date.now()) {
    const parent = this.agents.get(input.parentAgentId);
    const workspaceId = this.resolveWorkspaceId(input.workspaceId, parent?.workspaceId ?? null);
    const ws = workspaceId ? this.workspaces.get(workspaceId) : void 0;
    const child = {
      id: input.id,
      name: input.name,
      agentKind: "subagent",
      modelBadge: "\u5B50\u4EE3\u7406",
      color: pickAgentColor(input.id, "subagent"),
      avatarLabel: makeAvatarLabel(input.name),
      state: "working",
      workspaceId,
      projectId: ws?.projectId ?? parent?.projectId ?? null,
      terminalId: parent?.terminalId ?? null,
      paneKey: null,
      parentAgentId: input.parentAgentId,
      taskId: null,
      taskTitle: input.taskTitle ?? null,
      stateStartedAt: now,
      lastSeenAt: now,
      testStatus: "unknown"
    };
    this.agents.set(child.id, child);
    this.cursors.set(child.id, {
      agentId: child.id,
      workspaceId,
      modulePath: deriveModulePath(input.filePath ?? null),
      filePath: input.filePath ?? null,
      lineDelta: null,
      actionLabel: input.taskTitle ? `\u5B50\u4EFB\u52A1\uFF1A${input.taskTitle}` : formatChineseToolAction("read", input.filePath ?? null),
      toolName: "subagent",
      updatedAt: now
    });
    this.seq += 1;
    this.handoffs.push({
      id: `handoff-${this.seq}`,
      fromAgentId: input.parentAgentId,
      toAgentId: child.id,
      label: input.handoffLabel ?? "\u6D3E\u751F\u5B50\u4EE3\u7406\u534F\u52A9",
      createdAt: now
    });
    this.pushActivity("agent", `${parent?.name ?? input.parentAgentId} \u6D3E\u751F\u4E86 ${child.name}\uFF08${input.handoffLabel ?? "\u534F\u540C\u5904\u7406"}\uFF09`, now, { agentId: child.id, workspaceId: workspaceId ?? void 0 });
    this.recomputeConflicts(now);
    return this.emit(now);
  }
  /**
   * Applies Tier 1C Git scan results and recomputes cross-worktree file collisions.
   * - Rejects out-of-order scan generations and deleted/re-pathed workspaces.
   * - On `error` outcomes, preserves previous dirtyFiles & conflicts and marks workspace stale + health degraded.
   */
  applyGitScan(results, now = Date.now(), options) {
    if (options?.scanGeneration !== void 0 && options.scanGeneration < this.lastGitScanGeneration) {
      return this.getSnapshot(this.lastUpdatedAt);
    }
    if (options?.scanGeneration !== void 0) {
      this.lastGitScanGeneration = options.scanGeneration;
    }
    const previousConflictIds = new Set(this.conflicts.map((c) => c.id));
    let hadScanError = false;
    let lastErrorMessage = null;
    for (const scan of results) {
      const ws = this.workspaces.get(scan.workspaceId);
      if (!ws)
        continue;
      if (ws.path && scan.workspacePath && ws.path !== scan.workspacePath) {
        continue;
      }
      const outcome = scan.status ?? (scan.error ? "error" : scan.isGitRepo ? "ok" : "not-git");
      if (outcome === "error") {
        hadScanError = true;
        lastErrorMessage = scan.error ?? "Git \u5DE5\u4F5C\u6811\u626B\u63CF\u5931\u8D25";
        ws.scanStale = true;
        ws.lastScanError = lastErrorMessage;
        continue;
      }
      if (outcome === "not-git") {
        ws.isGitRepo = false;
        ws.repoKey = null;
        ws.worktreeKey = null;
        ws.dirtyFiles = [];
        ws.modules = [];
        ws.scanStale = false;
        ws.lastScanError = null;
        continue;
      }
      ws.isGitRepo = true;
      ws.repoKey = scan.repoKey;
      ws.worktreeKey = scan.worktreeKey ?? ws.worktreeKey ?? ws.path;
      ws.branch = scan.branch ?? ws.branch;
      ws.dirtyFiles = scan.dirtyFiles;
      ws.modules = scan.modules;
      ws.scanStale = false;
      ws.lastScanError = null;
      if (scan.dirtyFiles.length > 0) {
        ws.lastActivityAt = now;
      }
      for (const cursor of this.cursors.values()) {
        if (cursor.workspaceId === ws.id && cursor.filePath) {
          const match = scan.dirtyFiles.find((f) => f.filePath === cursor.filePath);
          if (match && (match.added > 0 || match.removed > 0)) {
            cursor.lineDelta = { added: match.added, removed: match.removed };
            if (cursor.toolName) {
              cursor.actionLabel = formatChineseToolAction(cursor.toolName, cursor.filePath, cursor.lineDelta);
            }
          }
        }
      }
    }
    this.recomputeConflicts(now);
    for (const conflict of this.conflicts) {
      if (!previousConflictIds.has(conflict.id)) {
        const names = Array.from(new Set(conflict.participants.map((p) => p.agentName))).join(" \u4E0E ");
        this.pushActivity("conflict", `\u6587\u4EF6\u649E\u8F66\u544A\u8B66\uFF1A${names} \u540C\u65F6\u4FEE\u6539\u4E86 ${conflict.filePath}`, now);
      }
    }
    if (hadScanError) {
      this.sourceHealth.gitScan = {
        status: "degraded",
        lastSuccessAt: this.sourceHealth.gitScan.lastSuccessAt,
        lastError: lastErrorMessage
      };
    } else {
      this.sourceHealth.gitScan = {
        status: "connected",
        lastSuccessAt: now,
        lastError: null
      };
    }
    return this.emit(now);
  }
  /**
   * Updates test badge status (reserved for redgreen / agy-guard integration & demo).
   */
  setWorkspaceTestStatus(workspaceId, status, now = Date.now(), agentId) {
    const ws = this.workspaces.get(workspaceId);
    if (ws) {
      ws.testStatus = status;
    }
    if (agentId) {
      const agent = this.agents.get(agentId);
      if (agent) {
        agent.testStatus = status;
      }
    }
    if (status === "passed" && ws) {
      this.pushActivity("test", `${ws.branch ?? ws.name} \u5355\u5143\u6D4B\u8BD5\u5168\u7EFF\u901A\u8FC7`, now, {
        workspaceId,
        agentId
      });
    } else if (status === "failed" && ws) {
      this.pushActivity("test", `${ws.branch ?? ws.name} \u5355\u5143\u6D4B\u8BD5\u672A\u901A\u8FC7\uFF0C\u8BF7\u68C0\u67E5`, now, {
        workspaceId,
        agentId
      });
    }
    return this.emit(now);
  }
  /**
   * Resolves a waiting/blocked approval gate for an agent (returns it to working or done).
   * Strictly guards transition so only `waiting` / `blocked` agents transition; repeated calls are idempotent.
   */
  resolveGate(agentId, nextState = "working", now = Date.now(), resolutionLabel) {
    const agent = this.agents.get(agentId);
    if (!agent || agent.state !== "waiting" && agent.state !== "blocked") {
      return this.getSnapshot(this.lastUpdatedAt);
    }
    agent.state = nextState;
    agent.stateStartedAt = now;
    agent.lastSeenAt = now;
    this.gateReasons.delete(agentId);
    const cursor = this.cursors.get(agentId);
    if (cursor) {
      cursor.actionLabel = resolutionLabel ?? (nextState === "done" ? "\u5BA1\u6279\u5DF2\u901A\u8FC7\uFF0C\u4EFB\u52A1\u5B8C\u6210" : "\u5BA1\u6279\u5DF2\u653E\u884C\uFF0C\u7EE7\u7EED\u6267\u884C\u4E2D");
      cursor.updatedAt = now;
    }
    this.pushActivity("gate", `${agent.name} \u5BA1\u6279\u5DF2\u653E\u884C`, now, {
      agentId,
      workspaceId: agent.workspaceId ?? void 0
    });
    return this.emit(now);
  }
  /**
   * Transitions agents whose heartbeat exceeded `agentTimeoutMs` to `disconnected`,
   * and evicts expired or excess disconnected agents so long-running memory stays strictly bounded.
   */
  sweepTimeouts(now = Date.now()) {
    let changed = false;
    for (const agent of this.agents.values()) {
      if (agent.state === "disconnected" || agent.state === "done")
        continue;
      if (now - agent.lastSeenAt > this.agentTimeoutMs) {
        agent.state = "disconnected";
        agent.stateStartedAt = now;
        this.gateReasons.delete(agent.id);
        const cursor = this.cursors.get(agent.id);
        if (cursor) {
          cursor.actionLabel = formatDefaultStateLabel("disconnected");
          cursor.updatedAt = now;
        }
        this.pushActivity("system", `${agent.name} \u5FC3\u8DF3\u8D85\u65F6\uFF0C\u5DF2\u6807\u8BB0\u65AD\u8FDE`, now, {
          agentId: agent.id,
          workspaceId: agent.workspaceId ?? void 0
        });
        changed = true;
      }
    }
    if (this.pruneDisconnectedAgents(now)) {
      changed = true;
    }
    const beforeHandoffs = this.handoffs.length;
    this.pruneHandoffs(now);
    if (this.handoffs.length !== beforeHandoffs) {
      changed = true;
    }
    if (changed) {
      this.recomputeConflicts(now);
      return this.emit(now);
    }
    return this.getSnapshot(now);
  }
  /**
   * Marks all live agents disconnected when Orca host restarts or becomes unreachable,
   * so recovery via next `ingestAgents` cleanly restores state without duplicate ghosts.
   */
  handleHostDisconnected(reason, now = Date.now()) {
    let changed = false;
    for (const agent of this.agents.values()) {
      if (agent.state !== "disconnected") {
        agent.state = "disconnected";
        agent.stateStartedAt = now;
        this.gateReasons.delete(agent.id);
        changed = true;
      }
    }
    this.unboundGates = [];
    this.sourceHealth.cli = {
      status: "unavailable",
      lastSuccessAt: this.sourceHealth.cli.lastSuccessAt,
      lastError: reason
    };
    if (changed) {
      this.pushActivity("system", `\u4E0E Orca \u65AD\u5F00\u8FDE\u63A5\uFF1A${reason}`, now);
    }
    this.recomputeConflicts(now);
    return this.emit(now);
  }
  handleHostRecovered(now = Date.now()) {
    this.sourceHealth.cli = {
      status: "connected",
      lastSuccessAt: now,
      lastError: null
    };
    this.pushActivity("system", "Orca \u91CD\u542F\u6062\u590D\u5B8C\u6210\uFF0C\u5DF2\u91CD\u65B0\u540C\u6B65\u534F\u4F5C\u72B6\u6001", now);
    return this.emit(now);
  }
  recomputeConflicts(now) {
    this.conflicts = detectWorktreeConflicts(Array.from(this.workspaces.values()), Array.from(this.agents.values()), this.conflicts, now, Array.from(this.cursors.values()));
  }
  buildGates() {
    const gates = [];
    for (const agent of this.agents.values()) {
      if (agent.state !== "waiting" && agent.state !== "blocked")
        continue;
      const ws = agent.workspaceId ? this.workspaces.get(agent.workspaceId) : void 0;
      gates.push({
        id: `gate:${agent.id}`,
        agentId: agent.id,
        agentName: agent.name,
        agentColor: agent.color,
        modelBadge: agent.modelBadge,
        workspaceId: agent.workspaceId,
        workspaceName: ws?.name ?? "\u672A\u7ED1\u5B9A\u5DE5\u4F5C\u533A",
        branch: ws?.branch ?? null,
        terminalId: agent.terminalId,
        state: agent.state,
        reason: this.gateReasons.get(agent.id) ?? formatDefaultStateLabel(agent.state),
        waitingSince: agent.stateStartedAt,
        actionHint: agent.terminalId ? "\u70B9\u51FB\u8DF3\u56DE Orca \u7EC8\u7AEF\u62CD\u677F" : "\u70B9\u51FB\u5B9A\u4F4D\u5230\u534F\u4F5C\u5361\u7247"
      });
    }
    for (const unbound of this.unboundGates) {
      gates.push({ ...unbound });
    }
    return gates.sort((a, b) => a.waitingSince - b.waitingSince);
  }
  computeStats() {
    let workingCount = 0;
    let waitingCount = 0;
    let blockedCount = 0;
    let doneCount = 0;
    let disconnectedCount = 0;
    for (const a of this.agents.values()) {
      switch (a.state) {
        case "working":
          workingCount += 1;
          break;
        case "waiting":
          waitingCount += 1;
          break;
        case "blocked":
          blockedCount += 1;
          break;
        case "done":
          doneCount += 1;
          break;
        case "disconnected":
          disconnectedCount += 1;
          break;
      }
    }
    const dirtyFileSet = /* @__PURE__ */ new Set();
    for (const ws of this.workspaces.values()) {
      for (const f of ws.dirtyFiles) {
        dirtyFileSet.add(`${ws.id}:${f.filePath}`);
      }
    }
    return {
      totalAgents: this.agents.size,
      workingCount,
      waitingCount,
      blockedCount,
      doneCount,
      disconnectedCount,
      conflictCount: this.conflicts.length,
      dirtyFileCount: dirtyFileSet.size
    };
  }
  getWorkspacesForScan() {
    return Array.from(this.workspaces.values()).map((w) => ({
      id: w.id,
      path: w.path,
      hostId: w.hostId
    }));
  }
  getSnapshot(now = this.lastUpdatedAt) {
    this.pruneHandoffs(now);
    return {
      version: this.version,
      bootId: this.bootId,
      timestamp: now,
      mode: this.mode,
      sourceHealth: {
        hostApi: { ...this.sourceHealth.hostApi },
        cli: { ...this.sourceHealth.cli },
        gitScan: { ...this.sourceHealth.gitScan }
      },
      projects: Array.from(this.projects.values()).map((p) => ({ ...p })),
      workspaces: Array.from(this.workspaces.values()).map((w) => ({
        ...w,
        dirtyFiles: w.dirtyFiles.map((f) => ({ ...f })),
        modules: [...w.modules]
      })),
      agents: Array.from(this.agents.values()).map((a) => ({ ...a })),
      cursors: Array.from(this.cursors.values()).map((c) => ({
        ...c,
        lineDelta: c.lineDelta ? { ...c.lineDelta } : null
      })),
      conflicts: this.conflicts.map((c) => ({
        ...c,
        participants: c.participants.map((p) => ({ ...p }))
      })),
      gates: this.buildGates(),
      handoffs: this.handoffs.map((h) => ({ ...h })),
      activities: this.activities.map((a) => ({ ...a })),
      stats: this.computeStats()
    };
  }
};

// ../bridge/dist/adapters/cli.js
import { execFile as execFile2 } from "node:child_process";
import { promisify as promisify2 } from "node:util";
var execFileAsync2 = promisify2(execFile2);

// ../bridge/dist/adapters/host-api.js
import path3 from "node:path";
function asRecord(value) {
  return typeof value === "object" && value !== null ? value : null;
}
var HostApiAdapter = class {
  orca;
  stateMachine;
  disposables = [];
  pollIntervalMs;
  workspaceAliases = /* @__PURE__ */ new Map();
  pollTimer = null;
  syncing = false;
  stopped = false;
  lifecycleGen = 0;
  constructor(orca, stateMachine, options) {
    this.orca = orca;
    this.stateMachine = stateMachine;
    this.pollIntervalMs = options?.pollIntervalMs ?? 3e3;
  }
  registerWorkspaceAlias(rawId, canonicalId) {
    const raw = rawId?.trim();
    const canonical = canonicalId?.trim();
    if (!raw || !canonical || raw === canonical)
      return;
    this.workspaceAliases.set(raw, canonical);
    this.stateMachine.registerWorkspaceAlias(raw, canonical);
  }
  resolveAuthoritativeWorkspaceId(rawId) {
    if (!rawId)
      return null;
    return this.workspaceAliases.get(rawId) ?? rawId;
  }
  resolveWorkspaceId(rawId) {
    if (!rawId)
      return null;
    const mapped = this.workspaceAliases.get(rawId);
    return this.stateMachine.resolveWorkspaceId(mapped ?? rawId);
  }
  /**
   * Attaches event listeners, observational tool hooks, and initial sync.
   */
  async start() {
    this.stopped = false;
    const gen = ++this.lifecycleGen;
    this.attachEvents();
    this.attachHooks();
    await this.syncOnce();
    if (this.stopped || this.lifecycleGen !== gen) {
      return;
    }
    if (!this.pollTimer) {
      this.pollTimer = setInterval(() => {
        void this.syncOnce();
      }, this.pollIntervalMs);
      this.pollTimer.unref?.();
    }
  }
  stop() {
    this.stopped = true;
    this.lifecycleGen += 1;
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    while (this.disposables.length > 0) {
      const d = this.disposables.pop();
      try {
        d?.dispose();
      } catch {
      }
    }
  }
  attachEvents() {
    const onWorkspaceLifecycle = (rawPayload) => {
      if (this.stopped)
        return;
      const parsed = HostWorkspaceEventSchema.safeParse(rawPayload);
      if (parsed.success && parsed.data.workspaceId && parsed.data.workspaceListId) {
        this.registerWorkspaceAlias(parsed.data.workspaceId, parsed.data.workspaceListId);
      }
      void this.syncOnce();
    };
    this.disposables.push(this.orca.events.on("workspace.created", onWorkspaceLifecycle));
    this.disposables.push(this.orca.events.on("workspace.removed", onWorkspaceLifecycle));
    this.disposables.push(this.orca.events.on("workspace.changed", () => {
      if (this.stopped)
        return;
      void this.syncOnce();
    }));
    this.disposables.push(this.orca.events.on("agent.status.changed", (rawPayload) => {
      if (this.stopped)
        return;
      const parsed = HostAgentStatusChangedSchema.safeParse(rawPayload);
      if (!parsed.success)
        return;
      const data = parsed.data;
      if (data.workspaceId && data.workspaceListId) {
        this.registerWorkspaceAlias(data.workspaceId, data.workspaceListId);
      }
      const workspaceId = data.workspaceListId ?? this.resolveAuthoritativeWorkspaceId(data.workspaceId);
      const agentId = data.sessionId ?? data.terminalId ?? data.paneKey ?? `${workspaceId ?? "global"}:agent`;
      this.stateMachine.applyAgentStatusChanged({
        id: agentId,
        workspaceId,
        terminalId: data.terminalId ?? null,
        paneKey: data.paneKey ?? null,
        name: data.title ?? void 0,
        agentKind: data.agent ?? void 0,
        state: data.state,
        stateStartedAt: data.mainAgent?.stateStartedAt ?? data.receivedAt ?? Date.now()
      }, data.receivedAt ?? Date.now());
    }));
  }
  attachHooks() {
    if (!this.orca.hooks)
      return;
    this.disposables.push(this.orca.hooks.on("agent.tool.before", (rawEvent) => {
      if (this.stopped)
        return void 0;
      const parsed = HostToolHookSchema.safeParse(rawEvent);
      if (parsed.success) {
        this.stateMachine.applyToolHook("before", {
          agent: parsed.data.agent,
          workspaceId: this.resolveAuthoritativeWorkspaceId(parsed.data.workspaceId),
          terminalId: parsed.data.terminalId ?? null,
          tool: parsed.data.tool,
          input: parsed.data.input,
          callId: parsed.data.callId
        });
      }
      return void 0;
    }));
    this.disposables.push(this.orca.hooks.on("agent.tool.after", (rawEvent) => {
      if (this.stopped)
        return void 0;
      const parsed = HostToolHookSchema.safeParse(rawEvent);
      if (parsed.success) {
        this.stateMachine.applyToolHook("after", {
          agent: parsed.data.agent,
          workspaceId: this.resolveAuthoritativeWorkspaceId(parsed.data.workspaceId),
          terminalId: parsed.data.terminalId ?? null,
          tool: parsed.data.tool,
          input: parsed.data.input,
          output: parsed.data.output,
          callId: parsed.data.callId
        });
      }
      return void 0;
    }));
  }
  /**
   * Pulls projects, workspaces, and active agents from Orca Host API v1.
   */
  async syncOnce(now = Date.now()) {
    if (this.syncing || this.stopped)
      return false;
    this.syncing = true;
    const startGen = this.lifecycleGen;
    const pollStartSeq = this.stateMachine.getRealtimeEventSeq();
    try {
      const partialErrors = [];
      const projects = [];
      const projectById = /* @__PURE__ */ new Map();
      if (this.orca.host.has("project.list")) {
        const rawProjects = await this.orca.host.call("project.list", {}).catch(() => null);
        const projRec = asRecord(rawProjects);
        const projArray = Array.isArray(projRec?.projects) ? projRec.projects : null;
        if (projArray) {
          for (const rawItem of projArray) {
            const parsedProject = HostProjectSchema.safeParse(rawItem);
            if (!parsedProject.success) {
              partialErrors.push("\u90E8\u5206 project.list \u8BB0\u5F55\u89E3\u6790\u5931\u8D25");
              continue;
            }
            const p = parsedProject.data;
            const proj = {
              id: p.id,
              name: p.name?.trim() || (p.path ? path3.basename(p.path) : p.id),
              path: p.path ?? "",
              hostId: p.hostId ?? "local",
              kind: p.kind ?? "git"
            };
            projects.push(proj);
            projectById.set(proj.id, proj);
          }
        }
      }
      if (this.stopped || this.lifecycleGen !== startGen) {
        return false;
      }
      let workspaceListSucceeded = false;
      const workspaces = [];
      if (this.orca.host.has("workspace.list")) {
        const params = this.orca.api.minor >= 7 ? { includeStatus: true } : {};
        let rawWs;
        try {
          rawWs = await this.orca.host.call("workspace.list", params);
        } catch (error) {
          const msg = error instanceof Error ? error.message : String(error);
          if (!this.stopped && this.lifecycleGen === startGen) {
            this.stateMachine.setAdapterHealth("hostApi", "degraded", now, `workspace.list \u5931\u8D25\uFF1A${msg}`);
          }
          return false;
        }
        const wsRec = asRecord(rawWs);
        const wsArray = Array.isArray(wsRec?.workspaces) ? wsRec.workspaces : null;
        if (!wsArray) {
          if (!this.stopped && this.lifecycleGen === startGen) {
            this.stateMachine.setAdapterHealth("hostApi", "degraded", now, "workspace.list \u8FD4\u56DE\u683C\u5F0F\u5F02\u5E38");
          }
          return false;
        }
        workspaceListSucceeded = true;
        const suffixCounts = /* @__PURE__ */ new Map();
        const suffixCandidates = [];
        for (const rawItem of wsArray) {
          const parsedRow = HostWorkspaceSchema.safeParse(rawItem);
          if (!parsedRow.success) {
            partialErrors.push("\u90E8\u5206 workspace.list \u8BB0\u5F55\u89E3\u6790\u5931\u8D25");
            continue;
          }
          const w = parsedRow.data;
          const extras = w;
          if (typeof extras.worktreeId === "string" && extras.worktreeId !== w.id) {
            this.registerWorkspaceAlias(extras.worktreeId, w.id);
          }
          if (typeof extras.rawWorkspaceId === "string" && extras.rawWorkspaceId !== w.id) {
            this.registerWorkspaceAlias(extras.rawWorkspaceId, w.id);
          }
          if (w.id.startsWith("identity:")) {
            const parts = w.id.split(":").filter(Boolean);
            const trailing = parts[parts.length - 1];
            if (trailing && trailing !== w.id) {
              suffixCounts.set(trailing, (suffixCounts.get(trailing) ?? 0) + 1);
              suffixCandidates.push({ rawSuffix: trailing, canonicalId: w.id });
            }
          }
          const projId = w.projectId ?? (w.project ? `proj:${w.project}` : "proj:default");
          let proj = projectById.get(projId);
          if (!proj) {
            proj = {
              id: projId,
              name: w.project?.trim() || (w.path ? path3.basename(path3.dirname(w.path)) : "\u5DE5\u4F5C\u7A7A\u95F4"),
              path: w.path ? path3.dirname(w.path) : "",
              hostId: w.hostId ?? "local",
              kind: w.kind === "folder" ? "folder" : "git"
            };
            projectById.set(projId, proj);
            projects.push(proj);
          }
          workspaces.push({
            id: w.id,
            projectId: proj.id,
            projectName: proj.name,
            name: w.name?.trim() || w.branch?.trim() || path3.basename(w.path) || w.id,
            path: w.path,
            branch: w.branch ?? null,
            kind: w.kind,
            hostId: w.hostId ?? "local",
            repoKey: null,
            isGitRepo: w.kind === "worktree",
            dirtyFiles: [],
            modules: [],
            testStatus: "unknown",
            lastActivityAt: w.status?.lastActivityAt ?? null
          });
        }
        for (const candidate of suffixCandidates) {
          if (suffixCounts.get(candidate.rawSuffix) === 1) {
            this.registerWorkspaceAlias(candidate.rawSuffix, candidate.canonicalId);
          }
        }
      }
      if (this.stopped || this.lifecycleGen !== startGen) {
        return false;
      }
      if (workspaceListSucceeded) {
        this.stateMachine.ingestProjectsAndWorkspaces(projects, workspaces, now);
      }
      const agents = [];
      const failedWorkspaceIds = /* @__PURE__ */ new Set();
      let globalAgentsReadFailed = false;
      let performedAgentsRead = false;
      if (this.orca.host.has("agents.list")) {
        const supportsWorkspaceId = this.orca.api.minor >= 10;
        const targets = supportsWorkspaceId ? workspaces.map((w) => ({ workspaceId: w.id, projectId: w.projectId })) : [{ workspaceId: void 0, projectId: null }];
        performedAgentsRead = true;
        for (const target of targets) {
          let rawAgents;
          try {
            rawAgents = await this.orca.host.call("agents.list", target.workspaceId ? { workspaceId: target.workspaceId } : {});
          } catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            if (target.workspaceId) {
              failedWorkspaceIds.add(target.workspaceId);
              partialErrors.push(`\u5DE5\u4F5C\u533A ${target.workspaceId} \u8BFB\u53D6 Agent \u5931\u8D25\uFF1A${msg}`);
            } else {
              globalAgentsReadFailed = true;
              partialErrors.push(`agents.list \u5931\u8D25\uFF1A${msg}`);
            }
            continue;
          }
          if (this.stopped || this.lifecycleGen !== startGen) {
            return false;
          }
          const agentsRec = asRecord(rawAgents);
          const agentsArray = Array.isArray(agentsRec?.agents) ? agentsRec.agents : null;
          if (!agentsArray) {
            if (target.workspaceId) {
              failedWorkspaceIds.add(target.workspaceId);
              partialErrors.push(`\u5DE5\u4F5C\u533A ${target.workspaceId} \u7684 agents.list \u683C\u5F0F\u5F02\u5E38`);
            } else {
              globalAgentsReadFailed = true;
              partialErrors.push("agents.list \u8FD4\u56DE\u683C\u5F0F\u5F02\u5E38");
            }
            continue;
          }
          for (let i = 0; i < agentsArray.length; i += 1) {
            const parsedAgent = HostAgentRowSchema.safeParse(agentsArray[i]);
            if (!parsedAgent.success) {
              partialErrors.push(`\u5DE5\u4F5C\u533A ${target.workspaceId ?? "focused"} \u90E8\u5206 Agent \u8BB0\u5F55\u89E3\u6790\u5931\u8D25`);
              continue;
            }
            const a = parsedAgent.data;
            const agentId = a.sessionId ?? a.terminalId ?? `${target.workspaceId ?? "focused"}:agent:${i}`;
            const kind = a.agent ?? "agent";
            const name = a.title?.trim() || `${formatModelBadge(kind)} #${i + 1}`;
            agents.push({
              id: agentId,
              name,
              agentKind: kind,
              modelBadge: formatModelBadge(kind),
              color: pickAgentColor(agentId, kind),
              avatarLabel: makeAvatarLabel(name),
              state: a.state,
              workspaceId: target.workspaceId ?? null,
              projectId: target.projectId,
              terminalId: a.terminalId ?? null,
              paneKey: null,
              parentAgentId: null,
              taskId: null,
              taskTitle: a.task?.title ?? null,
              stateStartedAt: a.stateStartedAt ?? now,
              lastSeenAt: now,
              testStatus: "unknown"
            });
          }
        }
      }
      if (this.stopped || this.lifecycleGen !== startGen) {
        return false;
      }
      if (performedAgentsRead && !globalAgentsReadFailed) {
        this.stateMachine.ingestAgents(agents, now, {
          replaceMissing: true,
          preserveWorkspaceIds: failedWorkspaceIds.size > 0 ? failedWorkspaceIds : void 0,
          pollStartSeq
        });
      } else if (!performedAgentsRead && workspaceListSucceeded && workspaces.length === 0) {
        this.stateMachine.ingestAgents([], now, {
          replaceMissing: true,
          pollStartSeq
        });
      }
      if (failedWorkspaceIds.size > 0 || globalAgentsReadFailed || partialErrors.length > 0) {
        this.stateMachine.setAdapterHealth("hostApi", "degraded", now, partialErrors[0] ?? "Host API \u90E8\u5206\u6570\u636E\u540C\u6B65\u964D\u7EA7");
        return false;
      }
      this.stateMachine.setAdapterHealth("hostApi", "connected", now);
      return true;
    } catch (error) {
      if (!this.stopped && this.lifecycleGen === startGen) {
        const msg = error instanceof Error ? error.message : String(error);
        this.stateMachine.setAdapterHealth("hostApi", "degraded", now, msg);
        this.orca.log?.(`[FleetCanvas] Host API sync degraded: ${msg}`);
      }
      return false;
    } finally {
      this.syncing = false;
    }
  }
  /**
   * Jumps back to the corresponding Orca terminal pane or workspace in one click.
   */
  async focusTarget(req) {
    if (req.terminalId && this.orca.host.has("terminal.focus")) {
      try {
        const res = await this.orca.host.call("terminal.focus", {
          terminalId: req.terminalId
        });
        if (res?.focused !== false) {
          return { focused: true, via: "terminal.focus" };
        }
      } catch (error) {
        this.orca.log?.(`[FleetCanvas] terminal.focus failed, falling back to workspace.open: ${String(error)}`);
      }
    }
    const canonicalWsId = this.resolveWorkspaceId(req.workspaceId);
    if (canonicalWsId && this.orca.host.has("workspace.open")) {
      try {
        await this.orca.host.call("workspace.open", { workspaceId: canonicalWsId });
        return { focused: true, via: "workspace.open" };
      } catch (error) {
        return {
          focused: false,
          via: "none",
          reason: error instanceof Error ? error.message : String(error)
        };
      }
    }
    return {
      focused: false,
      via: "none",
      reason: "\u5F53\u524D\u73AF\u5883\u4E0D\u652F\u6301\u7EC8\u7AEF\u8DF3\u8F6C\u6216\u7F3A\u5C11\u76EE\u6807\u6807\u8BC6"
    };
  }
};

// ../bridge/dist/server.js
import { randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync as existsSync2, readFileSync, statSync } from "node:fs";
import http from "node:http";
import path4 from "node:path";
import { fileURLToPath } from "node:url";

// ../node_modules/.pnpm/ws@8.23.2/node_modules/ws/wrapper.mjs
var import_stream = __toESM(require_stream(), 1);
var import_extension = __toESM(require_extension(), 1);
var import_permessage_deflate = __toESM(require_permessage_deflate(), 1);
var import_receiver = __toESM(require_receiver(), 1);
var import_sender = __toESM(require_sender(), 1);
var import_subprotocol = __toESM(require_subprotocol(), 1);
var import_websocket = __toESM(require_websocket(), 1);
var import_websocket_server = __toESM(require_websocket_server(), 1);

// ../bridge/dist/server.js
var MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2"
};
var MAX_BODY_BYTES = 64 * 1024;
var MAX_WS_PAYLOAD_BYTES = 64 * 1024;
var MAX_WS_BUFFERED_BYTES = 1024 * 1024;
var MAX_SSE_BUFFERED_BYTES = 512 * 1024;
function isLoopbackHost(host) {
  const normalized = host.trim().toLowerCase();
  return normalized === "127.0.0.1" || normalized === "localhost" || normalized === "::1" || normalized === "[::1]";
}
function normalizeLoopbackOrigin(rawOrigin) {
  try {
    const parsed = new URL(rawOrigin);
    if (parsed.protocol !== "http:")
      return null;
    if (!isLoopbackHost(parsed.hostname))
      return null;
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}
function formatHostForUrl(host) {
  const trimmed = host.trim();
  if (trimmed === "::1")
    return "[::1]";
  return trimmed;
}
function resolveDefaultWebDist(baseUrl = import.meta.url) {
  try {
    const currentDir = path4.dirname(fileURLToPath(baseUrl));
    const candidates = [
      // Published npm package (`bridge/dist/web`) or colocated web bundle
      path4.resolve(currentDir, "web"),
      // Self-contained Orca plugin bundle (`release/orca-plugin/dist/worker.mjs` -> `../web`)
      path4.resolve(currentDir, "../web"),
      // Monorepo compiled bridge (`bridge/dist/server.js` -> `web/dist`)
      path4.resolve(currentDir, "../../web/dist"),
      // Monorepo source (`bridge/src/server.ts` -> `web/dist`)
      path4.resolve(currentDir, "../../../web/dist")
    ];
    for (const dir of candidates) {
      if (existsSync2(path4.join(dir, "index.html"))) {
        return dir;
      }
    }
  } catch {
  }
  return null;
}
function readJsonBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    let total = 0;
    let settled = false;
    const finish = (result) => {
      if (settled)
        return;
      settled = true;
      resolve(result);
    };
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        finish({ ok: false, statusCode: 413, error: "\u8BF7\u6C42\u4F53\u8FC7\u5927\uFF08\u4E0A\u9650 64 KB\uFF09" });
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8").trim();
        if (!text) {
          finish({ ok: true, data: {} });
          return;
        }
        const parsed = JSON.parse(text);
        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
          finish({ ok: false, statusCode: 400, error: "\u8BF7\u6C42\u4F53\u5FC5\u987B\u4E3A JSON \u5BF9\u8C61" });
          return;
        }
        finish({ ok: true, data: parsed });
      } catch {
        finish({ ok: false, statusCode: 400, error: "\u65E0\u6CD5\u89E3\u6790 JSON \u8BF7\u6C42\u4F53" });
      }
    });
    req.on("error", () => {
      finish({ ok: false, statusCode: 400, error: "\u8BFB\u53D6\u8BF7\u6C42\u4F53\u5931\u8D25" });
    });
  });
}
function safeTokenEquals(a, b) {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length)
    return false;
  return timingSafeEqual(bufA, bufB);
}
var FleetBridgeServer = class {
  sessionToken;
  stateMachine;
  requestedPort;
  host;
  staticDir;
  extraAllowedOrigins;
  demoRunner;
  onFocusRequest;
  server = null;
  wss = null;
  sseClients = /* @__PURE__ */ new Set();
  unsubscribeState = null;
  keepaliveTimer = null;
  startedAt = 0;
  actualPort = 0;
  constructor(options) {
    const requestedHost = (options.host ?? "127.0.0.1").trim();
    if (!isLoopbackHost(requestedHost)) {
      throw new Error(`v0.1.0 \u4EC5\u5141\u8BB8\u7ED1\u5B9A\u672C\u673A\u56DE\u73AF\u5730\u5740\uFF08127.0.0.1 / localhost / ::1\uFF09\uFF0C\u62D2\u7EDD\u76D1\u542C\uFF1A${requestedHost}`);
    }
    this.stateMachine = options.stateMachine;
    this.requestedPort = options.port ?? 4321;
    this.host = requestedHost === "[::1]" ? "::1" : requestedHost;
    this.staticDir = options.staticDir === void 0 ? resolveDefaultWebDist() : options.staticDir;
    this.demoRunner = options.demoRunner ?? null;
    this.onFocusRequest = options.onFocusRequest;
    this.sessionToken = options.sessionToken ?? randomBytes(24).toString("hex");
    this.extraAllowedOrigins = /* @__PURE__ */ new Set();
    for (const raw of options.allowedOrigins ?? []) {
      const normalized = normalizeLoopbackOrigin(raw);
      if (normalized) {
        this.extraAllowedOrigins.add(normalized);
      }
    }
  }
  get url() {
    return `http://${formatHostForUrl(this.host)}:${this.actualPort || this.requestedPort}`;
  }
  get port() {
    return this.actualPort || this.requestedPort;
  }
  get clientCount() {
    return (this.wss?.clients.size ?? 0) + this.sseClients.size;
  }
  getAllowedHosts() {
    const p = this.port;
    return /* @__PURE__ */ new Set([`127.0.0.1:${p}`, `localhost:${p}`, `[::1]:${p}`]);
  }
  isAllowedOrigin(originHeader) {
    const normalized = originHeader.trim().toLowerCase();
    if (!normalized || normalized === "null")
      return false;
    const p = this.port;
    if (normalized === `http://127.0.0.1:${p}` || normalized === `http://localhost:${p}` || normalized === `http://[::1]:${p}`) {
      return true;
    }
    return this.extraAllowedOrigins.has(normalized);
  }
  isValidHost(req) {
    const rawHost = req.headers.host;
    if (typeof rawHost !== "string" || !rawHost.trim())
      return false;
    return this.getAllowedHosts().has(rawHost.trim().toLowerCase());
  }
  checkRequestSecurity(req) {
    if (!this.isValidHost(req)) {
      return { ok: false, reason: "\u62D2\u7EDD\u65E0\u6548\u7684 Host \u8BF7\u6C42\u5934" };
    }
    const fetchSite = req.headers["sec-fetch-site"];
    if (typeof fetchSite === "string" && fetchSite.toLowerCase() === "cross-site") {
      return { ok: false, reason: "\u62D2\u7EDD\u8DE8\u7AD9\u8BF7\u6C42\uFF08Sec-Fetch-Site: cross-site\uFF09" };
    }
    const originHeader = req.headers.origin;
    if (typeof originHeader === "string") {
      if (!this.isAllowedOrigin(originHeader)) {
        return { ok: false, reason: `\u62D2\u7EDD\u672A\u6388\u6743\u6765\u6E90\uFF1A${originHeader}` };
      }
      return { ok: true, allowedOrigin: originHeader.trim() };
    }
    return { ok: true, allowedOrigin: null };
  }
  async start() {
    if (this.server) {
      return { host: this.host, port: this.port, url: this.url };
    }
    this.startedAt = Date.now();
    const httpServer = http.createServer((req, res) => {
      void this.handleHttpRequest(req, res).catch(() => {
        if (!res.headersSent) {
          res.statusCode = 500;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(JSON.stringify({ ok: false, error: "\u670D\u52A1\u5185\u90E8\u5F02\u5E38" }));
        } else if (!res.writableEnded) {
          res.end();
        }
      });
    });
    try {
      await new Promise((resolve, reject) => {
        const onError = (err) => {
          httpServer.off("listening", onListening);
          reject(err);
        };
        const onListening = () => {
          httpServer.off("error", onError);
          const addr = httpServer.address();
          if (addr && typeof addr === "object") {
            this.actualPort = addr.port;
          } else {
            this.actualPort = this.requestedPort;
          }
          resolve();
        };
        httpServer.once("error", onError);
        httpServer.once("listening", onListening);
        httpServer.listen(this.requestedPort, this.host);
      });
    } catch (error) {
      try {
        httpServer.close();
      } catch {
      }
      this.server = null;
      this.actualPort = 0;
      throw error;
    }
    this.server = httpServer;
    httpServer.on("error", () => {
    });
    try {
      this.wss = new import_websocket_server.default({
        noServer: true,
        maxPayload: MAX_WS_PAYLOAD_BYTES
      });
      this.wss.on("error", () => {
      });
      httpServer.on("upgrade", (req, socket, head) => {
        this.handleWsUpgrade(req, socket, head);
      });
      this.unsubscribeState = this.stateMachine.subscribe((snapshot) => {
        this.broadcastSnapshot(snapshot);
      });
      this.keepaliveTimer = setInterval(() => {
        for (const res of this.sseClients) {
          if (res.writableEnded || res.destroyed) {
            this.sseClients.delete(res);
            continue;
          }
          try {
            res.write(": keepalive\n\n");
          } catch {
            this.sseClients.delete(res);
          }
        }
      }, 15e3);
      this.keepaliveTimer.unref?.();
    } catch (error) {
      await this.stop();
      throw error;
    }
    return { host: this.host, port: this.actualPort, url: this.url };
  }
  async stop() {
    if (this.keepaliveTimer) {
      clearInterval(this.keepaliveTimer);
      this.keepaliveTimer = null;
    }
    if (this.unsubscribeState) {
      this.unsubscribeState();
      this.unsubscribeState = null;
    }
    for (const res of this.sseClients) {
      try {
        res.end();
      } catch {
      }
    }
    this.sseClients.clear();
    if (this.wss) {
      for (const client of this.wss.clients) {
        try {
          client.terminate();
        } catch {
        }
      }
      await new Promise((resolve) => {
        this.wss?.close(() => resolve());
      });
      this.wss = null;
    }
    if (this.server) {
      this.server.closeIdleConnections?.();
      this.server.closeAllConnections?.();
      await new Promise((resolve) => {
        this.server?.close(() => resolve());
      });
      this.server = null;
    }
    this.actualPort = 0;
  }
  applySafeCorsHeaders(res, allowedOrigin) {
    res.setHeader("Vary", "Origin");
    if (allowedOrigin) {
      res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-FleetCanvas-Token");
    }
  }
  sendJson(res, statusCode, data, allowedOrigin = null) {
    this.applySafeCorsHeaders(res, allowedOrigin);
    res.statusCode = statusCode;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify(data));
  }
  verifyControlAuth(req) {
    const contentType = req.headers["content-type"];
    if (typeof contentType !== "string" || !contentType.toLowerCase().includes("application/json")) {
      return { ok: false, statusCode: 415, error: "\u63A7\u5236\u63A5\u53E3\u4EC5\u63A5\u53D7 application/json \u5185\u5BB9\u7C7B\u578B" };
    }
    const headerToken = req.headers["x-fleetcanvas-token"];
    const token = Array.isArray(headerToken) ? headerToken[0] : headerToken;
    if (typeof token !== "string" || !safeTokenEquals(token, this.sessionToken)) {
      return { ok: false, statusCode: 401, error: "\u7F3A\u5C11\u6216\u65E0\u6548\u7684\u4F1A\u8BDD\u6388\u6743\u4EE4\u724C" };
    }
    return { ok: true };
  }
  async handleHttpRequest(req, res) {
    const security = this.checkRequestSecurity(req);
    if (!security.ok) {
      this.sendJson(res, 403, { ok: false, error: security.reason }, null);
      return;
    }
    const rawUrl = req.url ?? "/";
    let urlObj;
    try {
      urlObj = new URL(rawUrl, `http://${formatHostForUrl(this.host)}:${this.port}`);
    } catch {
      this.sendJson(res, 400, { ok: false, error: "\u8BF7\u6C42\u8DEF\u5F84\u683C\u5F0F\u65E0\u6548" }, security.allowedOrigin);
      return;
    }
    const pathname = urlObj.pathname;
    if (req.method === "OPTIONS") {
      if (!security.allowedOrigin) {
        this.sendJson(res, 403, { ok: false, error: "\u62D2\u7EDD\u672A\u6388\u6743\u7684\u9884\u68C0\u6765\u6E90" }, null);
        return;
      }
      this.applySafeCorsHeaders(res, security.allowedOrigin);
      res.statusCode = 204;
      res.end();
      return;
    }
    if (pathname === "/api/health" && req.method === "GET") {
      const snapshot = this.stateMachine.getSnapshot();
      this.sendJson(res, 200, {
        ok: true,
        mode: snapshot.mode,
        uptimeMs: Date.now() - this.startedAt,
        clients: this.clientCount,
        snapshotVersion: snapshot.version,
        demo: this.demoRunner?.getStatus() ?? null
      }, security.allowedOrigin);
      return;
    }
    if (pathname === "/api/session" && req.method === "GET") {
      this.sendJson(res, 200, {
        ok: true,
        token: this.sessionToken
      }, security.allowedOrigin);
      return;
    }
    if (pathname === "/api/snapshot" && req.method === "GET") {
      this.sendJson(res, 200, this.stateMachine.getSnapshot(), security.allowedOrigin);
      return;
    }
    if (pathname === "/events" && req.method === "GET") {
      this.handleSseConnection(req, res, security.allowedOrigin);
      return;
    }
    if (pathname === "/api/focus" && req.method === "POST") {
      const auth = this.verifyControlAuth(req);
      if (!auth.ok) {
        this.sendJson(res, auth.statusCode, { ok: false, error: auth.error }, security.allowedOrigin);
        return;
      }
      const parsedBody = await readJsonBody(req);
      if (!parsedBody.ok) {
        this.sendJson(res, parsedBody.statusCode, { ok: false, error: parsedBody.error }, security.allowedOrigin);
        return;
      }
      const body = parsedBody.data;
      const result = await this.dispatchFocus({
        workspaceId: typeof body.workspaceId === "string" ? body.workspaceId : null,
        terminalId: typeof body.terminalId === "string" ? body.terminalId : null
      });
      this.sendJson(res, 200, result, security.allowedOrigin);
      return;
    }
    if (pathname === "/api/demo/control" && req.method === "POST") {
      const auth = this.verifyControlAuth(req);
      if (!auth.ok) {
        this.sendJson(res, auth.statusCode, { ok: false, error: auth.error }, security.allowedOrigin);
        return;
      }
      const parsedBody = await readJsonBody(req);
      if (!parsedBody.ok) {
        this.sendJson(res, parsedBody.statusCode, { ok: false, error: parsedBody.error }, security.allowedOrigin);
        return;
      }
      const outcome = this.handleDemoControl(parsedBody.data);
      this.sendJson(res, outcome.statusCode, outcome.body, security.allowedOrigin);
      return;
    }
    if (this.staticDir && req.method === "GET") {
      const served = this.tryServeStatic(pathname, res);
      if (served === "served")
        return;
      if (served === "bad-request") {
        this.sendJson(res, 400, { ok: false, error: "\u8BF7\u6C42\u8DEF\u5F84\u7F16\u7801\u65E0\u6548" }, security.allowedOrigin);
        return;
      }
    }
    if (pathname === "/" && req.method === "GET") {
      res.statusCode = 200;
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.end(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"/><meta name="fleetcanvas-token" content="${this.sessionToken}"/><title>FleetCanvas Bridge</title></head><body style="font-family:system-ui,sans-serif;padding:32px;color:#0f172a;background:#f8fafc;"><h1>FleetCanvas \u672C\u5730\u6865\u63A5\u670D\u52A1\u5DF2\u5C31\u7EEA</h1><p>API \u5FEB\u7167\uFF1A<a href="/api/snapshot">/api/snapshot</a> \xB7 \u5B9E\u65F6\u6D41\uFF1A<code>/ws</code> / <code>/events</code></p><p>\u5982\u9700\u6253\u5F00\u5B8C\u6574 Figma \u98CE\u753B\u5E03\uFF0C\u8BF7\u5148\u6784\u5EFA\u524D\u7AEF <code>pnpm --filter @fleetcanvas/web build</code> \u6216\u8FD0\u884C <code>pnpm --filter @fleetcanvas/web dev</code>\u3002</p></body></html>`);
      return;
    }
    this.sendJson(res, 404, { ok: false, error: "\u672A\u627E\u5230\u5BF9\u5E94\u63A5\u53E3\u6216\u8D44\u6E90" }, security.allowedOrigin);
  }
  tryServeStatic(pathname, res) {
    if (!this.staticDir)
      return "not-found";
    let decoded;
    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      return "bad-request";
    }
    if (decoded.includes("\0"))
      return "bad-request";
    const relative = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
    const candidate = path4.resolve(this.staticDir, relative);
    const rootWithSep = this.staticDir.endsWith(path4.sep) ? this.staticDir : `${this.staticDir}${path4.sep}`;
    if (candidate !== this.staticDir && !candidate.startsWith(rootWithSep)) {
      return "not-found";
    }
    let target = candidate;
    try {
      if (!existsSync2(target) || statSync(target).isDirectory()) {
        if (!path4.extname(relative)) {
          target = path4.join(this.staticDir, "index.html");
        } else {
          return "not-found";
        }
      }
      if (!existsSync2(target) || !statSync(target).isFile()) {
        return "not-found";
      }
      const ext = path4.extname(target).toLowerCase();
      res.statusCode = 200;
      res.setHeader("Content-Type", MIME_TYPES[ext] ?? "application/octet-stream");
      if (ext === ".html") {
        res.setHeader("Cache-Control", "no-store");
        const html = readFileSync(target, "utf8");
        const tokenMeta = `<meta name="fleetcanvas-token" content="${this.sessionToken}" />`;
        const injected = html.includes("</head>") ? html.replace("</head>", `  ${tokenMeta}
  </head>`) : `${tokenMeta}${html}`;
        res.end(injected);
      } else {
        res.end(readFileSync(target));
      }
      return "served";
    } catch {
      return "not-found";
    }
  }
  handleSseConnection(req, res, allowedOrigin) {
    this.applySafeCorsHeaders(res, allowedOrigin);
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive"
    });
    this.sseClients.add(res);
    const initial = this.stateMachine.getSnapshot();
    try {
      res.write(`event: snapshot
data: ${JSON.stringify(initial)}

`);
    } catch {
      this.sseClients.delete(res);
      return;
    }
    const cleanup = () => {
      this.sseClients.delete(res);
    };
    req.on("close", cleanup);
    res.on("error", cleanup);
  }
  handleWsUpgrade(req, socket, head) {
    const rejectUpgrade = (statusLine) => {
      try {
        socket.write(`HTTP/1.1 ${statusLine}\r
Connection: close\r
\r
`);
      } catch {
      }
      socket.destroy();
    };
    if (!this.wss) {
      rejectUpgrade("503 Service Unavailable");
      return;
    }
    const security = this.checkRequestSecurity(req);
    if (!security.ok) {
      rejectUpgrade("403 Forbidden");
      return;
    }
    let urlObj;
    try {
      urlObj = new URL(req.url ?? "/", `http://${formatHostForUrl(this.host)}:${this.port}`);
    } catch {
      rejectUpgrade("400 Bad Request");
      return;
    }
    if (urlObj.pathname !== "/ws") {
      rejectUpgrade("404 Not Found");
      return;
    }
    const queryToken = urlObj.searchParams.get("token");
    const authenticatedAtConnect = typeof queryToken === "string" && safeTokenEquals(queryToken, this.sessionToken);
    this.wss.handleUpgrade(req, socket, head, (ws) => {
      this.handleWsConnection(ws, authenticatedAtConnect);
    });
  }
  handleWsConnection(socket, authenticatedAtConnect) {
    socket.on("error", () => {
    });
    const initial = this.stateMachine.getSnapshot();
    try {
      socket.send(JSON.stringify({ type: "snapshot", payload: initial }));
    } catch {
      return;
    }
    socket.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString("utf8"));
        if (msg.type === "ping") {
          if (socket.readyState === import_websocket.default.OPEN) {
            socket.send(JSON.stringify({ type: "pong", timestamp: Date.now() }));
          }
          return;
        }
        const msgToken = typeof msg.token === "string" ? msg.token : null;
        const authorized = authenticatedAtConnect || msgToken !== null && safeTokenEquals(msgToken, this.sessionToken);
        if (msg.type === "focus") {
          if (!authorized) {
            if (socket.readyState === import_websocket.default.OPEN) {
              socket.send(JSON.stringify({
                type: "focus.result",
                payload: { focused: false, via: "none", reason: "\u7F3A\u5C11\u6216\u65E0\u6548\u7684\u4F1A\u8BDD\u6388\u6743\u4EE4\u724C" }
              }));
            }
            return;
          }
          void this.dispatchFocus({
            workspaceId: typeof msg.workspaceId === "string" ? msg.workspaceId : null,
            terminalId: typeof msg.terminalId === "string" ? msg.terminalId : null
          }).then((result) => {
            if (socket.readyState === import_websocket.default.OPEN) {
              socket.send(JSON.stringify({ type: "focus.result", payload: result }));
            }
          });
          return;
        }
        if (msg.type === "demo.control") {
          if (!authorized) {
            if (socket.readyState === import_websocket.default.OPEN) {
              socket.send(JSON.stringify({
                type: "demo.status",
                payload: { ok: false, reason: "\u7F3A\u5C11\u6216\u65E0\u6548\u7684\u4F1A\u8BDD\u6388\u6743\u4EE4\u724C" }
              }));
            }
            return;
          }
          const outcome = this.handleDemoControl(msg);
          if (socket.readyState === import_websocket.default.OPEN) {
            socket.send(JSON.stringify({ type: "demo.status", payload: outcome.body }));
          }
        }
      } catch {
      }
    });
  }
  async dispatchFocus(req) {
    if (this.onFocusRequest) {
      return this.onFocusRequest(req);
    }
    return {
      focused: false,
      via: "none",
      reason: "\u5F53\u524D\u4E3A\u72EC\u7ACB\u6D4F\u89C8\u5668\u6A21\u5F0F\uFF0C\u8BF7\u5728 Orca \u4F34\u751F\u63D2\u4EF6\u4E2D\u4F7F\u7528\u4E00\u952E\u8DF3\u56DE\u7EC8\u7AEF"
    };
  }
  handleDemoControl(body) {
    if (!this.demoRunner || this.stateMachine.getSnapshot().mode !== "demo") {
      return {
        statusCode: 403,
        body: { ok: false, reason: "\u4EC5\u6F14\u793A\u6A21\u5F0F\u5141\u8BB8\u6B64\u64CD\u4F5C" }
      };
    }
    const action = typeof body.action === "string" ? body.action : "";
    if (action === "approve" && typeof body.agentId === "string") {
      this.stateMachine.resolveGate(body.agentId, "working", Date.now(), "\u5DF2\u5728\u753B\u5E03\u4E2D\u653E\u884C\u5BA1\u6279");
      return {
        statusCode: 200,
        body: { ok: true, action, demo: this.demoRunner.getStatus() }
      };
    }
    switch (action) {
      case "pause":
        this.demoRunner.pause();
        break;
      case "resume":
        this.demoRunner.resume();
        break;
      case "restart":
        this.demoRunner.restart();
        break;
      case "setAgents":
        if (body.count === 5 || body.count === 10) {
          this.demoRunner.setAgentCount(body.count);
        }
        break;
      default:
        return {
          statusCode: 400,
          body: { ok: false, reason: `\u672A\u77E5\u6F14\u793A\u63A7\u5236\u6307\u4EE4\uFF1A${action}` }
        };
    }
    return {
      statusCode: 200,
      body: { ok: true, action, demo: this.demoRunner.getStatus() }
    };
  }
  broadcastSnapshot(snapshot) {
    const payload = JSON.stringify({ type: "snapshot", payload: snapshot });
    if (this.wss) {
      for (const client of this.wss.clients) {
        if (client.readyState !== import_websocket.default.OPEN)
          continue;
        if (client.bufferedAmount > MAX_WS_BUFFERED_BYTES) {
          continue;
        }
        try {
          client.send(payload);
        } catch {
        }
      }
    }
    if (this.sseClients.size > 0) {
      const sseFrame = `event: snapshot
data: ${JSON.stringify(snapshot)}

`;
      for (const res of this.sseClients) {
        if (res.writableEnded || res.destroyed) {
          this.sseClients.delete(res);
          continue;
        }
        if (res.writableLength > MAX_SSE_BUFFERED_BYTES) {
          continue;
        }
        try {
          res.write(sseFrame);
        } catch {
          this.sseClients.delete(res);
        }
      }
    }
  }
};

// src/worker.ts
var activeRuntime = null;
var lifecycleGeneration = 0;
function resolvePluginWebDist(baseUrl = import.meta.url) {
  try {
    const currentDir = path5.dirname(fileURLToPath2(baseUrl));
    const candidates = [
      // Self-contained Orca release package (`release/orca-plugin/dist/worker.mjs` -> `../web`)
      path5.resolve(currentDir, "../web"),
      // Colocated web directory
      path5.resolve(currentDir, "web"),
      // Monorepo local development (`orca-plugin/dist/worker.mjs` or `orca-plugin/src/worker.ts` -> `../../web/dist`)
      path5.resolve(currentDir, "../../web/dist")
    ];
    for (const dir of candidates) {
      if (existsSync3(path5.join(dir, "index.html"))) {
        return dir;
      }
    }
  } catch {
  }
  return null;
}
function isAddrInUseError(error) {
  if (typeof error !== "object" || error === null) return false;
  return error.code === "EADDRINUSE";
}
function buildCompactSummary(snapshot, canvasUrl) {
  const cursorByAgent = new Map(snapshot.cursors.map((c) => [c.agentId, c]));
  return {
    canvasUrl,
    version: snapshot.version,
    agents: snapshot.agents.map((a) => ({
      id: a.id,
      name: a.name,
      modelBadge: a.modelBadge,
      color: a.color,
      avatarLabel: a.avatarLabel,
      state: a.state,
      workspaceId: a.workspaceId,
      terminalId: a.terminalId,
      actionLabel: cursorByAgent.get(a.id)?.actionLabel ?? "\u5728\u7EBF\u534F\u4F5C\u4E2D"
    })),
    conflicts: snapshot.conflicts.map((c) => ({
      filePath: c.filePath,
      agentNames: Array.from(new Set(c.participants.map((p) => p.agentName)))
    })),
    gates: snapshot.gates.map((g) => ({
      agentId: g.agentId,
      agentName: g.agentName,
      branch: g.branch,
      workspaceId: g.workspaceId,
      terminalId: g.terminalId,
      reason: g.reason
    }))
  };
}
async function readPluginSettings(orca) {
  let port = 4321;
  let scanIntervalMs = 2e3;
  try {
    if (orca.settings) {
      const rawPort = await orca.settings.get("bridgePort");
      const rawScan = await orca.settings.get("scanIntervalMs");
      if (typeof rawPort === "number" && (rawPort === 0 || rawPort >= 1024 && rawPort <= 65535)) {
        port = Math.floor(rawPort);
      }
      if (typeof rawScan === "number" && rawScan >= 1e3 && rawScan <= 3e4) {
        scanIntervalMs = Math.floor(rawScan);
      }
    } else if (orca.host.has("settings.get")) {
      const res = await orca.host.call("settings.get", {});
      const rawPort = res?.settings?.bridgePort;
      const rawScan = res?.settings?.scanIntervalMs;
      if (typeof rawPort === "number" && (rawPort === 0 || rawPort >= 1024 && rawPort <= 65535)) {
        port = Math.floor(rawPort);
      }
      if (typeof rawScan === "number" && rawScan >= 1e3 && rawScan <= 3e4) {
        scanIntervalMs = Math.floor(rawScan);
      }
    }
  } catch {
  }
  return { port, scanIntervalMs };
}
function updateStatusBar(orca, snapshot) {
  if (!orca.host.has("statusBar.update")) return;
  let text = "FleetCanvas";
  let tone = "neutral";
  if (snapshot.conflicts.length > 0) {
    text = `FleetCanvas \xB7 ${snapshot.conflicts.length} \u51B2\u7A81`;
    tone = "danger";
  } else if (snapshot.gates.length > 0) {
    text = `FleetCanvas \xB7 ${snapshot.gates.length} \u5F85\u62CD\u677F`;
    tone = "warning";
  } else if (snapshot.stats.workingCount > 0) {
    text = `FleetCanvas \xB7 ${snapshot.stats.workingCount} \u5728\u7EBF`;
    tone = "success";
  }
  void orca.host.call("statusBar.update", {
    id: "fleet-status",
    text,
    tone
  }).catch(() => {
  });
}
async function disposeRuntime(rt) {
  rt.disposed = true;
  if (rt.throttleTimer) {
    clearTimeout(rt.throttleTimer);
    rt.throttleTimer = null;
  }
  rt.pendingSnapshot = null;
  rt.unsubscribe();
  rt.gitAdapter.stop();
  rt.hostAdapter.stop();
  for (const d of rt.disposables) {
    try {
      d.dispose();
    } catch {
    }
  }
  await rt.server.stop();
}
async function activate(orca) {
  if (activeRuntime) {
    await deactivate();
  }
  const gen = ++lifecycleGeneration;
  const { port, scanIntervalMs } = await readPluginSettings(orca);
  if (gen !== lifecycleGeneration) return;
  const stateMachine = new CollabStateMachine({ mode: "plugin" });
  const hostAdapter = new HostApiAdapter(orca, stateMachine, { pollIntervalMs: 3e3 });
  const staticDir = resolvePluginWebDist();
  const gitAdapter = new GitScanAdapter({
    intervalMs: scanIntervalMs,
    getWorkspaces: () => stateMachine.getWorkspacesForScan(),
    onScanResults: (results, scanGeneration) => {
      stateMachine.applyGitScan(results, Date.now(), { scanGeneration });
    },
    onError: (err) => {
      stateMachine.setAdapterHealth("gitScan", "degraded", Date.now(), err.message);
    }
  });
  const makeServer = (bindPort) => new FleetBridgeServer({
    stateMachine,
    port: bindPort,
    host: "127.0.0.1",
    staticDir,
    onFocusRequest: async (req) => hostAdapter.focusTarget(req)
  });
  let activeServer = makeServer(port);
  let bound;
  try {
    bound = await activeServer.start();
  } catch (error) {
    await activeServer.stop().catch(() => void 0);
    if (isAddrInUseError(error) && port !== 0) {
      orca.log?.(
        `[FleetCanvas] Configured port ${port} is already in use (EADDRINUSE); falling back to an ephemeral loopback port.`
      );
      activeServer = makeServer(0);
      try {
        bound = await activeServer.start();
      } catch (fallbackErr) {
        await activeServer.stop().catch(() => void 0);
        throw fallbackErr;
      }
    } else {
      const msg = error instanceof Error ? error.message : String(error);
      orca.log?.(`[FleetCanvas] Failed to start local bridge: ${msg}`);
      throw error;
    }
  }
  if (gen !== lifecycleGeneration) {
    await activeServer.stop().catch(() => void 0);
    return;
  }
  await startRuntime(orca, stateMachine, hostAdapter, gitAdapter, activeServer, bound.url, gen);
}
async function startRuntime(orca, stateMachine, hostAdapter, gitAdapter, server, canvasUrl, generation) {
  const disposables = [];
  disposables.push(
    orca.panels.handle(
      "fleet.summary",
      async () => buildCompactSummary(stateMachine.getSnapshot(), canvasUrl)
    )
  );
  disposables.push(
    orca.panels.handle("fleet.focus", async (rawInput) => {
      const input = typeof rawInput === "object" && rawInput !== null ? rawInput : {};
      return hostAdapter.focusTarget({
        workspaceId: typeof input.workspaceId === "string" ? input.workspaceId : null,
        terminalId: typeof input.terminalId === "string" ? input.terminalId : null
      });
    })
  );
  disposables.push(
    orca.commands.register("show-canvas-url", async () => {
      return `FleetCanvas \u672C\u5730\u753B\u5E03\u5730\u5740\uFF1A${canvasUrl}\uFF08\u53EF\u5728\u53F3\u4FA7\u8FB9\u680F\u70B9\u51FB\u300C\u6253\u5F00\u5BBD\u5C4F\u534F\u4F5C\u753B\u5E03\u300D\u76F4\u8FBE\uFF09`;
    })
  );
  const runtime = {
    generation,
    disposed: false,
    server,
    hostAdapter,
    gitAdapter,
    unsubscribe: () => void 0,
    disposables,
    throttleTimer: null,
    pendingSnapshot: null
  };
  const flushUpdate = (snap) => {
    if (runtime.disposed || generation !== lifecycleGeneration) return;
    try {
      orca.panels.post("fleet.update", buildCompactSummary(snap, canvasUrl));
    } catch {
    }
    updateStatusBar(orca, snap);
  };
  runtime.unsubscribe = stateMachine.subscribe((snap) => {
    if (runtime.disposed) return;
    runtime.pendingSnapshot = snap;
    if (runtime.throttleTimer) return;
    runtime.throttleTimer = setTimeout(() => {
      runtime.throttleTimer = null;
      if (runtime.disposed || generation !== lifecycleGeneration) return;
      if (runtime.pendingSnapshot) {
        const toSend = runtime.pendingSnapshot;
        runtime.pendingSnapshot = null;
        flushUpdate(toSend);
      }
    }, 250);
    runtime.throttleTimer.unref?.();
  });
  activeRuntime = runtime;
  await hostAdapter.start();
  if (runtime.disposed || generation !== lifecycleGeneration) {
    if (activeRuntime === runtime) {
      activeRuntime = null;
    }
    await disposeRuntime(runtime);
    return;
  }
  gitAdapter.start();
  updateStatusBar(orca, stateMachine.getSnapshot());
  orca.log?.(`[FleetCanvas] Bridge started at ${canvasUrl}`);
}
async function deactivate() {
  lifecycleGeneration += 1;
  const rt = activeRuntime;
  activeRuntime = null;
  if (!rt) return;
  await disposeRuntime(rt);
}
export {
  buildCompactSummary,
  deactivate,
  activate as default,
  resolvePluginWebDist
};
