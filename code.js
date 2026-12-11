/* QR engine embedded offline — no CDN, no internet needed. Kazuhiko Arase qrcode-generator (MIT) */
//---------------------------------------------------------------------
//
// QR Code Generator for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//  http://www.opensource.org/licenses/mit-license.php
//
// The word 'QR Code' is registered trademark of
// DENSO WAVE INCORPORATED
//  http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------

var qrcode = function() {

  //---------------------------------------------------------------------
  // qrcode
  //---------------------------------------------------------------------

  /**
   * qrcode
   * @param typeNumber 1 to 40
   * @param errorCorrectionLevel 'L','M','Q','H'
   */
  var qrcode = function(typeNumber, errorCorrectionLevel) {

    var PAD0 = 0xEC;
    var PAD1 = 0x11;

    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];

    var _this = {};

    var makeImpl = function(test, maskPattern) {

      _moduleCount = _typeNumber * 4 + 17;
      _modules = function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      }(_moduleCount);

      setupPositionProbePattern(0, 0);
      setupPositionProbePattern(_moduleCount - 7, 0);
      setupPositionProbePattern(0, _moduleCount - 7);
      setupPositionAdjustPattern();
      setupTimingPattern();
      setupTypeInfo(test, maskPattern);

      if (_typeNumber >= 7) {
        setupTypeNumber(test);
      }

      if (_dataCache == null) {
        _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
      }

      mapData(_dataCache, maskPattern);
    };

    var setupPositionProbePattern = function(row, col) {

      for (var r = -1; r <= 7; r += 1) {

        if (row + r <= -1 || _moduleCount <= row + r) continue;

        for (var c = -1; c <= 7; c += 1) {

          if (col + c <= -1 || _moduleCount <= col + c) continue;

          if ( (0 <= r && r <= 6 && (c == 0 || c == 6) )
              || (0 <= c && c <= 6 && (r == 0 || r == 6) )
              || (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
            _modules[row + r][col + c] = true;
          } else {
            _modules[row + r][col + c] = false;
          }
        }
      }
    };

    var getBestMaskPattern = function() {

      var minLostPoint = 0;
      var pattern = 0;

      for (var i = 0; i < 8; i += 1) {

        makeImpl(true, i);

        var lostPoint = QRUtil.getLostPoint(_this);

        if (i == 0 || minLostPoint > lostPoint) {
          minLostPoint = lostPoint;
          pattern = i;
        }
      }

      return pattern;
    };

    var setupTimingPattern = function() {

      for (var r = 8; r < _moduleCount - 8; r += 1) {
        if (_modules[r][6] != null) {
          continue;
        }
        _modules[r][6] = (r % 2 == 0);
      }

      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = (c % 2 == 0);
      }
    };

    var setupPositionAdjustPattern = function() {

      var pos = QRUtil.getPatternPosition(_typeNumber);

      for (var i = 0; i < pos.length; i += 1) {

        for (var j = 0; j < pos.length; j += 1) {

          var row = pos[i];
          var col = pos[j];

          if (_modules[row][col] != null) {
            continue;
          }

          for (var r = -2; r <= 2; r += 1) {

            for (var c = -2; c <= 2; c += 1) {

              if (r == -2 || r == 2 || c == -2 || c == 2
                  || (r == 0 && c == 0) ) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    };

    var setupTypeNumber = function(test) {

      var bits = QRUtil.getBCHTypeNumber(_typeNumber);

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };

    var setupTypeInfo = function(test, maskPattern) {

      var data = (_errorCorrectionLevel << 3) | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data);

      // vertical
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }

      // horizontal
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }

      // fixed module
      _modules[_moduleCount - 8][8] = (!test);
    };

    var mapData = function(data, maskPattern) {

      var inc = -1;
      var row = _moduleCount - 1;
      var bitIndex = 7;
      var byteIndex = 0;
      var maskFunc = QRUtil.getMaskFunction(maskPattern);

      for (var col = _moduleCount - 1; col > 0; col -= 2) {

        if (col == 6) col -= 1;

        while (true) {

          for (var c = 0; c < 2; c += 1) {

            if (_modules[row][col - c] == null) {

              var dark = false;

              if (byteIndex < data.length) {
                dark = ( ( (data[byteIndex] >>> bitIndex) & 1) == 1);
              }

              var mask = maskFunc(row, col - c);

              if (mask) {
                dark = !dark;
              }

              _modules[row][col - c] = dark;
              bitIndex -= 1;

              if (bitIndex == -1) {
                byteIndex += 1;
                bitIndex = 7;
              }
            }
          }

          row += inc;

          if (row < 0 || _moduleCount <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    };

    var createBytes = function(buffer, rsBlocks) {

      var offset = 0;

      var maxDcCount = 0;
      var maxEcCount = 0;

      var dcdata = new Array(rsBlocks.length);
      var ecdata = new Array(rsBlocks.length);

      for (var r = 0; r < rsBlocks.length; r += 1) {

        var dcCount = rsBlocks[r].dataCount;
        var ecCount = rsBlocks[r].totalCount - dcCount;

        maxDcCount = Math.max(maxDcCount, dcCount);
        maxEcCount = Math.max(maxEcCount, ecCount);

        dcdata[r] = new Array(dcCount);

        for (var i = 0; i < dcdata[r].length; i += 1) {
          dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;

        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);

        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = (modIndex >= 0)? modPoly.getAt(modIndex) : 0;
        }
      }

      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }

      var data = new Array(totalCodeCount);
      var index = 0;

      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data[index] = dcdata[r][i];
            index += 1;
          }
        }
      }

      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data[index] = ecdata[r][i];
            index += 1;
          }
        }
      }

      return data;
    };

    var createData = function(typeNumber, errorCorrectionLevel, dataList) {

      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);

      var buffer = qrBitBuffer();

      for (var i = 0; i < dataList.length; i += 1) {
        var data = dataList[i];
        buffer.put(data.getMode(), 4);
        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
        data.write(buffer);
      }

      // calc num max data.
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }

      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw 'code length overflow. ('
          + buffer.getLengthInBits()
          + '>'
          + totalDataCount * 8
          + ')';
      }

      // end code
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }

      // padding
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }

      // padding
      while (true) {

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD0, 8);

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD1, 8);
      }

      return createBytes(buffer, rsBlocks);
    };

    _this.addData = function(data, mode) {

      mode = mode || 'Byte';

      var newData = null;

      switch(mode) {
      case 'Numeric' :
        newData = qrNumber(data);
        break;
      case 'Alphanumeric' :
        newData = qrAlphaNum(data);
        break;
      case 'Byte' :
        newData = qr8BitByte(data);
        break;
      case 'Kanji' :
        newData = qrKanji(data);
        break;
      default :
        throw 'mode:' + mode;
      }

      _dataList.push(newData);
      _dataCache = null;
    };

    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + ',' + col;
      }
      return _modules[row][col];
    };

    _this.getModuleCount = function() {
      return _moduleCount;
    };

    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber = 1;

        for (; typeNumber < 40; typeNumber++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
          var buffer = qrBitBuffer();

          for (var i = 0; i < _dataList.length; i++) {
            var data = _dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
            data.write(buffer);
          }

          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }

          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }

        _typeNumber = typeNumber;
      }

      makeImpl(false, getBestMaskPattern() );
    };

    _this.createTableTag = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var qrHtml = '';

      qrHtml += '<table style="';
      qrHtml += ' border-width: 0px; border-style: none;';
      qrHtml += ' border-collapse: collapse;';
      qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
      qrHtml += '">';
      qrHtml += '<tbody>';

      for (var r = 0; r < _this.getModuleCount(); r += 1) {

        qrHtml += '<tr>';

        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += ' border-width: 0px; border-style: none;';
          qrHtml += ' border-collapse: collapse;';
          qrHtml += ' padding: 0px; margin: 0px;';
          qrHtml += ' width: ' + cellSize + 'px;';
          qrHtml += ' height: ' + cellSize + 'px;';
          qrHtml += ' background-color: ';
          qrHtml += _this.isDark(r, c)? '#000000' : '#ffffff';
          qrHtml += ';';
          qrHtml += '"/>';
        }

        qrHtml += '</tr>';
      }

      qrHtml += '</tbody>';
      qrHtml += '</table>';

      return qrHtml;
    };

    _this.createSvgTag = function(cellSize, margin, alt, title) {

      var opts = {};
      if (typeof arguments[0] == 'object') {
        // Called by options.
        opts = arguments[0];
        // overwrite cellSize and margin.
        cellSize = opts.cellSize;
        margin = opts.margin;
        alt = opts.alt;
        title = opts.title;
      }

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      // Compose alt property surrogate
      alt = (typeof alt === 'string') ? {text: alt} : alt || {};
      alt.text = alt.text || null;
      alt.id = (alt.text) ? alt.id || 'qrcode-description' : null;

      // Compose title property surrogate
      title = (typeof title === 'string') ? {text: title} : title || {};
      title.text = title.text || null;
      title.id = (title.text) ? title.id || 'qrcode-title' : null;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var c, mc, r, mr, qrSvg='', rect;

      rect = 'l' + cellSize + ',0 0,' + cellSize +
        ' -' + cellSize + ',0 0,-' + cellSize + 'z ';

      qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
      qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : '';
      qrSvg += ' viewBox="0 0 ' + size + ' ' + size + '" ';
      qrSvg += ' preserveAspectRatio="xMinYMin meet"';
      qrSvg += (title.text || alt.text) ? ' role="img" aria-labelledby="' +
          escapeXml([title.id, alt.id].join(' ').trim() ) + '"' : '';
      qrSvg += '>';
      qrSvg += (title.text) ? '<title id="' + escapeXml(title.id) + '">' +
          escapeXml(title.text) + '</title>' : '';
      qrSvg += (alt.text) ? '<description id="' + escapeXml(alt.id) + '">' +
          escapeXml(alt.text) + '</description>' : '';
      qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
      qrSvg += '<path d="';

      for (r = 0; r < _this.getModuleCount(); r += 1) {
        mr = r * cellSize + margin;
        for (c = 0; c < _this.getModuleCount(); c += 1) {
          if (_this.isDark(r, c) ) {
            mc = c*cellSize+margin;
            qrSvg += 'M' + mc + ',' + mr + rect;
          }
        }
      }

      qrSvg += '" stroke="transparent" fill="black"/>';
      qrSvg += '</svg>';

      return qrSvg;
    };

    _this.createDataURL = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor( (x - min) / cellSize);
          var r = Math.floor( (y - min) / cellSize);
          return _this.isDark(r, c)? 0 : 1;
        } else {
          return 1;
        }
      } );
    };

    _this.createImgTag = function(cellSize, margin, alt) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;

      var img = '';
      img += '<img';
      img += '\u0020src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += '\u0020width="';
      img += size;
      img += '"';
      img += '\u0020height="';
      img += size;
      img += '"';
      if (alt) {
        img += '\u0020alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += '/>';

      return img;
    };

    var escapeXml = function(s) {
      var escaped = '';
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch(c) {
        case '<': escaped += '&lt;'; break;
        case '>': escaped += '&gt;'; break;
        case '&': escaped += '&amp;'; break;
        case '"': escaped += '&quot;'; break;
        default : escaped += c; break;
        }
      }
      return escaped;
    };

    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r1, r2, p;

      var blocks = {
        '██': '█',
        '█ ': '▀',
        ' █': '▄',
        '  ': ' '
      };

      var blocksLastLineNoMargin = {
        '██': '▀',
        '█ ': '▀',
        ' █': ' ',
        '  ': ' '
      };

      var ascii = '';
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = '█';

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = ' ';
          }

          if (min <= x && x < max && min <= y+1 && y+1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += ' ';
          }
          else {
            p += '█';
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          ascii += (margin < 1 && y+1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
        }

        ascii += '\n';
      }

      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size+1).join('▀');
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;

      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }

      cellSize -= 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r, p;

      var white = Array(cellSize+1).join('██');
      var black = Array(cellSize+1).join('  ');

      var ascii = '';
      var line = '';
      for (y = 0; y < size; y += 1) {
        r = Math.floor( (y - min) / cellSize);
        line = '';
        for (x = 0; x < size; x += 1) {
          p = 1;

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          line += p ? white : black;
        }

        for (r = 0; r < cellSize; r += 1) {
          ascii += line + '\n';
        }
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
          context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
        }
      }
    }

    return _this;
  };

  //---------------------------------------------------------------------
  // qrcode.stringToBytes
  //---------------------------------------------------------------------

  qrcode.stringToBytesFuncs = {
    'default' : function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 0xff);
      }
      return bytes;
    }
  };

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];

  //---------------------------------------------------------------------
  // qrcode.createStringToBytes
  //---------------------------------------------------------------------

  /**
   * @param unicodeData base64 string of byte array.
   * [16bit Unicode],[16bit Bytes], ...
   * @param numChars
   */
  qrcode.createStringToBytes = function(unicodeData, numChars) {

    // create conversion map.

    var unicodeMap = function() {

      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw 'eof';
        return b;
      };

      var count = 0;
      var unicodeMap = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode( (b0 << 8) | b1);
        var v = (b2 << 8) | b3;
        unicodeMap[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + ' != ' + numChars;
      }

      return unicodeMap;
    }();

    var unknownChar = '?'.charCodeAt(0);

    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == 'number') {
            if ( (b & 0xff) == b) {
              // 1byte
              bytes.push(b);
            } else {
              // 2bytes
              bytes.push(b >>> 8);
              bytes.push(b & 0xff);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };

  //---------------------------------------------------------------------
  // QRMode
  //---------------------------------------------------------------------

  var QRMode = {
    MODE_NUMBER :    1 << 0,
    MODE_ALPHA_NUM : 1 << 1,
    MODE_8BIT_BYTE : 1 << 2,
    MODE_KANJI :     1 << 3
  };

  //---------------------------------------------------------------------
  // QRErrorCorrectionLevel
  //---------------------------------------------------------------------

  var QRErrorCorrectionLevel = {
    L : 1,
    M : 0,
    Q : 3,
    H : 2
  };

  //---------------------------------------------------------------------
  // QRMaskPattern
  //---------------------------------------------------------------------

  var QRMaskPattern = {
    PATTERN000 : 0,
    PATTERN001 : 1,
    PATTERN010 : 2,
    PATTERN011 : 3,
    PATTERN100 : 4,
    PATTERN101 : 5,
    PATTERN110 : 6,
    PATTERN111 : 7
  };

  //---------------------------------------------------------------------
  // QRUtil
  //---------------------------------------------------------------------

  var QRUtil = function() {

    var PATTERN_POSITION_TABLE = [
      [],
      [6, 18],
      [6, 22],
      [6, 26],
      [6, 30],
      [6, 34],
      [6, 22, 38],
      [6, 24, 42],
      [6, 26, 46],
      [6, 28, 50],
      [6, 30, 54],
      [6, 32, 58],
      [6, 34, 62],
      [6, 26, 46, 66],
      [6, 26, 48, 70],
      [6, 26, 50, 74],
      [6, 30, 54, 78],
      [6, 30, 56, 82],
      [6, 30, 58, 86],
      [6, 34, 62, 90],
      [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98],
      [6, 30, 54, 78, 102],
      [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110],
      [6, 30, 58, 86, 114],
      [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130],
      [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138],
      [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146],
      [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154],
      [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]
    ];
    var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
    var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
    var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

    var _this = {};

    var getBCHDigit = function(data) {
      var digit = 0;
      while (data != 0) {
        digit += 1;
        data >>>= 1;
      }
      return digit;
    };

    _this.getBCHTypeInfo = function(data) {
      var d = data << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15) ) );
      }
      return ( (data << 10) | d) ^ G15_MASK;
    };

    _this.getBCHTypeNumber = function(data) {
      var d = data << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18) ) );
      }
      return (data << 12) | d;
    };

    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };

    _this.getMaskFunction = function(maskPattern) {

      switch (maskPattern) {

      case QRMaskPattern.PATTERN000 :
        return function(i, j) { return (i + j) % 2 == 0; };
      case QRMaskPattern.PATTERN001 :
        return function(i, j) { return i % 2 == 0; };
      case QRMaskPattern.PATTERN010 :
        return function(i, j) { return j % 3 == 0; };
      case QRMaskPattern.PATTERN011 :
        return function(i, j) { return (i + j) % 3 == 0; };
      case QRMaskPattern.PATTERN100 :
        return function(i, j) { return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 == 0; };
      case QRMaskPattern.PATTERN101 :
        return function(i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
      case QRMaskPattern.PATTERN110 :
        return function(i, j) { return ( (i * j) % 2 + (i * j) % 3) % 2 == 0; };
      case QRMaskPattern.PATTERN111 :
        return function(i, j) { return ( (i * j) % 3 + (i + j) % 2) % 2 == 0; };

      default :
        throw 'bad maskPattern:' + maskPattern;
      }
    };

    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0) );
      }
      return a;
    };

    _this.getLengthInBits = function(mode, type) {

      if (1 <= type && type < 10) {

        // 1 - 9

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 10;
        case QRMode.MODE_ALPHA_NUM : return 9;
        case QRMode.MODE_8BIT_BYTE : return 8;
        case QRMode.MODE_KANJI     : return 8;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 27) {

        // 10 - 26

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 12;
        case QRMode.MODE_ALPHA_NUM : return 11;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 10;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 41) {

        // 27 - 40

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 14;
        case QRMode.MODE_ALPHA_NUM : return 13;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 12;
        default :
          throw 'mode:' + mode;
        }

      } else {
        throw 'type:' + type;
      }
    };

    _this.getLostPoint = function(qrcode) {

      var moduleCount = qrcode.getModuleCount();

      var lostPoint = 0;

      // LEVEL1

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {

          var sameCount = 0;
          var dark = qrcode.isDark(row, col);

          for (var r = -1; r <= 1; r += 1) {

            if (row + r < 0 || moduleCount <= row + r) {
              continue;
            }

            for (var c = -1; c <= 1; c += 1) {

              if (col + c < 0 || moduleCount <= col + c) {
                continue;
              }

              if (r == 0 && c == 0) {
                continue;
              }

              if (dark == qrcode.isDark(row + r, col + c) ) {
                sameCount += 1;
              }
            }
          }

          if (sameCount > 5) {
            lostPoint += (3 + sameCount - 5);
          }
        }
      };

      // LEVEL2

      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode.isDark(row, col) ) count += 1;
          if (qrcode.isDark(row + 1, col) ) count += 1;
          if (qrcode.isDark(row, col + 1) ) count += 1;
          if (qrcode.isDark(row + 1, col + 1) ) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }

      // LEVEL3

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row, col + 1)
              &&  qrcode.isDark(row, col + 2)
              &&  qrcode.isDark(row, col + 3)
              &&  qrcode.isDark(row, col + 4)
              && !qrcode.isDark(row, col + 5)
              &&  qrcode.isDark(row, col + 6) ) {
            lostPoint += 40;
          }
        }
      }

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row + 1, col)
              &&  qrcode.isDark(row + 2, col)
              &&  qrcode.isDark(row + 3, col)
              &&  qrcode.isDark(row + 4, col)
              && !qrcode.isDark(row + 5, col)
              &&  qrcode.isDark(row + 6, col) ) {
            lostPoint += 40;
          }
        }
      }

      // LEVEL4

      var darkCount = 0;

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode.isDark(row, col) ) {
            darkCount += 1;
          }
        }
      }

      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;

      return lostPoint;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // QRMath
  //---------------------------------------------------------------------

  var QRMath = function() {

    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);

    // initialize tables
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4]
        ^ EXP_TABLE[i - 5]
        ^ EXP_TABLE[i - 6]
        ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i] ] = i;
    }

    var _this = {};

    _this.glog = function(n) {

      if (n < 1) {
        throw 'glog(' + n + ')';
      }

      return LOG_TABLE[n];
    };

    _this.gexp = function(n) {

      while (n < 0) {
        n += 255;
      }

      while (n >= 256) {
        n -= 255;
      }

      return EXP_TABLE[n];
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrPolynomial
  //---------------------------------------------------------------------

  function qrPolynomial(num, shift) {

    if (typeof num.length == 'undefined') {
      throw num.length + '/' + shift;
    }

    var _num = function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num[i] = num[i + offset];
      }
      return _num;
    }();

    var _this = {};

    _this.getAt = function(index) {
      return _num[index];
    };

    _this.getLength = function() {
      return _num.length;
    };

    _this.multiply = function(e) {

      var num = new Array(_this.getLength() + e.getLength() - 1);

      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i) ) + QRMath.glog(e.getAt(j) ) );
        }
      }

      return qrPolynomial(num, 0);
    };

    _this.mod = function(e) {

      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }

      var ratio = QRMath.glog(_this.getAt(0) ) - QRMath.glog(e.getAt(0) );

      var num = new Array(_this.getLength() );
      for (var i = 0; i < _this.getLength(); i += 1) {
        num[i] = _this.getAt(i);
      }

      for (var i = 0; i < e.getLength(); i += 1) {
        num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i) ) + ratio);
      }

      // recursive call
      return qrPolynomial(num, 0).mod(e);
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // QRRSBlock
  //---------------------------------------------------------------------

  var QRRSBlock = function() {

    var RS_BLOCK_TABLE = [

      // L
      // M
      // Q
      // H

      // 1
      [1, 26, 19],
      [1, 26, 16],
      [1, 26, 13],
      [1, 26, 9],

      // 2
      [1, 44, 34],
      [1, 44, 28],
      [1, 44, 22],
      [1, 44, 16],

      // 3
      [1, 70, 55],
      [1, 70, 44],
      [2, 35, 17],
      [2, 35, 13],

      // 4
      [1, 100, 80],
      [2, 50, 32],
      [2, 50, 24],
      [4, 25, 9],

      // 5
      [1, 134, 108],
      [2, 67, 43],
      [2, 33, 15, 2, 34, 16],
      [2, 33, 11, 2, 34, 12],

      // 6
      [2, 86, 68],
      [4, 43, 27],
      [4, 43, 19],
      [4, 43, 15],

      // 7
      [2, 98, 78],
      [4, 49, 31],
      [2, 32, 14, 4, 33, 15],
      [4, 39, 13, 1, 40, 14],

      // 8
      [2, 121, 97],
      [2, 60, 38, 2, 61, 39],
      [4, 40, 18, 2, 41, 19],
      [4, 40, 14, 2, 41, 15],

      // 9
      [2, 146, 116],
      [3, 58, 36, 2, 59, 37],
      [4, 36, 16, 4, 37, 17],
      [4, 36, 12, 4, 37, 13],

      // 10
      [2, 86, 68, 2, 87, 69],
      [4, 69, 43, 1, 70, 44],
      [6, 43, 19, 2, 44, 20],
      [6, 43, 15, 2, 44, 16],

      // 11
      [4, 101, 81],
      [1, 80, 50, 4, 81, 51],
      [4, 50, 22, 4, 51, 23],
      [3, 36, 12, 8, 37, 13],

      // 12
      [2, 116, 92, 2, 117, 93],
      [6, 58, 36, 2, 59, 37],
      [4, 46, 20, 6, 47, 21],
      [7, 42, 14, 4, 43, 15],

      // 13
      [4, 133, 107],
      [8, 59, 37, 1, 60, 38],
      [8, 44, 20, 4, 45, 21],
      [12, 33, 11, 4, 34, 12],

      // 14
      [3, 145, 115, 1, 146, 116],
      [4, 64, 40, 5, 65, 41],
      [11, 36, 16, 5, 37, 17],
      [11, 36, 12, 5, 37, 13],

      // 15
      [5, 109, 87, 1, 110, 88],
      [5, 65, 41, 5, 66, 42],
      [5, 54, 24, 7, 55, 25],
      [11, 36, 12, 7, 37, 13],

      // 16
      [5, 122, 98, 1, 123, 99],
      [7, 73, 45, 3, 74, 46],
      [15, 43, 19, 2, 44, 20],
      [3, 45, 15, 13, 46, 16],

      // 17
      [1, 135, 107, 5, 136, 108],
      [10, 74, 46, 1, 75, 47],
      [1, 50, 22, 15, 51, 23],
      [2, 42, 14, 17, 43, 15],

      // 18
      [5, 150, 120, 1, 151, 121],
      [9, 69, 43, 4, 70, 44],
      [17, 50, 22, 1, 51, 23],
      [2, 42, 14, 19, 43, 15],

      // 19
      [3, 141, 113, 4, 142, 114],
      [3, 70, 44, 11, 71, 45],
      [17, 47, 21, 4, 48, 22],
      [9, 39, 13, 16, 40, 14],

      // 20
      [3, 135, 107, 5, 136, 108],
      [3, 67, 41, 13, 68, 42],
      [15, 54, 24, 5, 55, 25],
      [15, 43, 15, 10, 44, 16],

      // 21
      [4, 144, 116, 4, 145, 117],
      [17, 68, 42],
      [17, 50, 22, 6, 51, 23],
      [19, 46, 16, 6, 47, 17],

      // 22
      [2, 139, 111, 7, 140, 112],
      [17, 74, 46],
      [7, 54, 24, 16, 55, 25],
      [34, 37, 13],

      // 23
      [4, 151, 121, 5, 152, 122],
      [4, 75, 47, 14, 76, 48],
      [11, 54, 24, 14, 55, 25],
      [16, 45, 15, 14, 46, 16],

      // 24
      [6, 147, 117, 4, 148, 118],
      [6, 73, 45, 14, 74, 46],
      [11, 54, 24, 16, 55, 25],
      [30, 46, 16, 2, 47, 17],

      // 25
      [8, 132, 106, 4, 133, 107],
      [8, 75, 47, 13, 76, 48],
      [7, 54, 24, 22, 55, 25],
      [22, 45, 15, 13, 46, 16],

      // 26
      [10, 142, 114, 2, 143, 115],
      [19, 74, 46, 4, 75, 47],
      [28, 50, 22, 6, 51, 23],
      [33, 46, 16, 4, 47, 17],

      // 27
      [8, 152, 122, 4, 153, 123],
      [22, 73, 45, 3, 74, 46],
      [8, 53, 23, 26, 54, 24],
      [12, 45, 15, 28, 46, 16],

      // 28
      [3, 147, 117, 10, 148, 118],
      [3, 73, 45, 23, 74, 46],
      [4, 54, 24, 31, 55, 25],
      [11, 45, 15, 31, 46, 16],

      // 29
      [7, 146, 116, 7, 147, 117],
      [21, 73, 45, 7, 74, 46],
      [1, 53, 23, 37, 54, 24],
      [19, 45, 15, 26, 46, 16],

      // 30
      [5, 145, 115, 10, 146, 116],
      [19, 75, 47, 10, 76, 48],
      [15, 54, 24, 25, 55, 25],
      [23, 45, 15, 25, 46, 16],

      // 31
      [13, 145, 115, 3, 146, 116],
      [2, 74, 46, 29, 75, 47],
      [42, 54, 24, 1, 55, 25],
      [23, 45, 15, 28, 46, 16],

      // 32
      [17, 145, 115],
      [10, 74, 46, 23, 75, 47],
      [10, 54, 24, 35, 55, 25],
      [19, 45, 15, 35, 46, 16],

      // 33
      [17, 145, 115, 1, 146, 116],
      [14, 74, 46, 21, 75, 47],
      [29, 54, 24, 19, 55, 25],
      [11, 45, 15, 46, 46, 16],

      // 34
      [13, 145, 115, 6, 146, 116],
      [14, 74, 46, 23, 75, 47],
      [44, 54, 24, 7, 55, 25],
      [59, 46, 16, 1, 47, 17],

      // 35
      [12, 151, 121, 7, 152, 122],
      [12, 75, 47, 26, 76, 48],
      [39, 54, 24, 14, 55, 25],
      [22, 45, 15, 41, 46, 16],

      // 36
      [6, 151, 121, 14, 152, 122],
      [6, 75, 47, 34, 76, 48],
      [46, 54, 24, 10, 55, 25],
      [2, 45, 15, 64, 46, 16],

      // 37
      [17, 152, 122, 4, 153, 123],
      [29, 74, 46, 14, 75, 47],
      [49, 54, 24, 10, 55, 25],
      [24, 45, 15, 46, 46, 16],

      // 38
      [4, 152, 122, 18, 153, 123],
      [13, 74, 46, 32, 75, 47],
      [48, 54, 24, 14, 55, 25],
      [42, 45, 15, 32, 46, 16],

      // 39
      [20, 147, 117, 4, 148, 118],
      [40, 75, 47, 7, 76, 48],
      [43, 54, 24, 22, 55, 25],
      [10, 45, 15, 67, 46, 16],

      // 40
      [19, 148, 118, 6, 149, 119],
      [18, 75, 47, 31, 76, 48],
      [34, 54, 24, 34, 55, 25],
      [20, 45, 15, 61, 46, 16]
    ];

    var qrRSBlock = function(totalCount, dataCount) {
      var _this = {};
      _this.totalCount = totalCount;
      _this.dataCount = dataCount;
      return _this;
    };

    var _this = {};

    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {

      switch(errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default :
        return undefined;
      }
    };

    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {

      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);

      if (typeof rsBlock == 'undefined') {
        throw 'bad rs block @ typeNumber:' + typeNumber +
            '/errorCorrectionLevel:' + errorCorrectionLevel;
      }

      var length = rsBlock.length / 3;

      var list = [];

      for (var i = 0; i < length; i += 1) {

        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];

        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount) );
        }
      }

      return list;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrBitBuffer
  //---------------------------------------------------------------------

  var qrBitBuffer = function() {

    var _buffer = [];
    var _length = 0;

    var _this = {};

    _this.getBuffer = function() {
      return _buffer;
    };

    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return ( (_buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
    };

    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
      }
    };

    _this.getLengthInBits = function() {
      return _length;
    };

    _this.putBit = function(bit) {

      var bufIndex = Math.floor(_length / 8);
      if (_buffer.length <= bufIndex) {
        _buffer.push(0);
      }

      if (bit) {
        _buffer[bufIndex] |= (0x80 >>> (_length % 8) );
      }

      _length += 1;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrNumber
  //---------------------------------------------------------------------

  var qrNumber = function(data) {

    var _mode = QRMode.MODE_NUMBER;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var data = _data;

      var i = 0;

      while (i + 2 < data.length) {
        buffer.put(strToNum(data.substring(i, i + 3) ), 10);
        i += 3;
      }

      if (i < data.length) {
        if (data.length - i == 1) {
          buffer.put(strToNum(data.substring(i, i + 1) ), 4);
        } else if (data.length - i == 2) {
          buffer.put(strToNum(data.substring(i, i + 2) ), 7);
        }
      }
    };

    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i) );
      }
      return num;
    };

    var chatToNum = function(c) {
      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      }
      throw 'illegal char :' + c;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrAlphaNum
  //---------------------------------------------------------------------

  var qrAlphaNum = function(data) {

    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var s = _data;

      var i = 0;

      while (i + 1 < s.length) {
        buffer.put(
          getCode(s.charAt(i) ) * 45 +
          getCode(s.charAt(i + 1) ), 11);
        i += 2;
      }

      if (i < s.length) {
        buffer.put(getCode(s.charAt(i) ), 6);
      }
    };

    var getCode = function(c) {

      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      } else if ('A' <= c && c <= 'Z') {
        return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        switch (c) {
        case ' ' : return 36;
        case '$' : return 37;
        case '%' : return 38;
        case '*' : return 39;
        case '+' : return 40;
        case '-' : return 41;
        case '.' : return 42;
        case '/' : return 43;
        case ':' : return 44;
        default :
          throw 'illegal char :' + c;
        }
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qr8BitByte
  //---------------------------------------------------------------------

  var qr8BitByte = function(data) {

    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data;
    var _bytes = qrcode.stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _bytes.length;
    };

    _this.write = function(buffer) {
      for (var i = 0; i < _bytes.length; i += 1) {
        buffer.put(_bytes[i], 8);
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrKanji
  //---------------------------------------------------------------------

  var qrKanji = function(data) {

    var _mode = QRMode.MODE_KANJI;
    var _data = data;

    var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
    if (!stringToBytes) {
      throw 'sjis not supported.';
    }
    !function(c, code) {
      // self test for sjis support.
      var test = stringToBytes(c);
      if (test.length != 2 || ( (test[0] << 8) | test[1]) != code) {
        throw 'sjis not supported.';
      }
    }('\u53cb', 0x9746);

    var _bytes = stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };

    _this.write = function(buffer) {

      var data = _bytes;

      var i = 0;

      while (i + 1 < data.length) {

        var c = ( (0xff & data[i]) << 8) | (0xff & data[i + 1]);

        if (0x8140 <= c && c <= 0x9FFC) {
          c -= 0x8140;
        } else if (0xE040 <= c && c <= 0xEBBF) {
          c -= 0xC140;
        } else {
          throw 'illegal char at ' + (i + 1) + '/' + c;
        }

        c = ( (c >>> 8) & 0xff) * 0xC0 + (c & 0xff);

        buffer.put(c, 13);

        i += 2;
      }

      if (i < data.length) {
        throw 'illegal char at ' + (i + 1);
      }
    };

    return _this;
  };

  //=====================================================================
  // GIF Support etc.
  //

  //---------------------------------------------------------------------
  // byteArrayOutputStream
  //---------------------------------------------------------------------

  var byteArrayOutputStream = function() {

    var _bytes = [];

    var _this = {};

    _this.writeByte = function(b) {
      _bytes.push(b & 0xff);
    };

    _this.writeShort = function(i) {
      _this.writeByte(i);
      _this.writeByte(i >>> 8);
    };

    _this.writeBytes = function(b, off, len) {
      off = off || 0;
      len = len || b.length;
      for (var i = 0; i < len; i += 1) {
        _this.writeByte(b[i + off]);
      }
    };

    _this.writeString = function(s) {
      for (var i = 0; i < s.length; i += 1) {
        _this.writeByte(s.charCodeAt(i) );
      }
    };

    _this.toByteArray = function() {
      return _bytes;
    };

    _this.toString = function() {
      var s = '';
      s += '[';
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ',';
        }
        s += _bytes[i];
      }
      s += ']';
      return s;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64EncodeOutputStream
  //---------------------------------------------------------------------

  var base64EncodeOutputStream = function() {

    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = '';

    var _this = {};

    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 0x3f) );
    };

    var encode = function(n) {
      if (n < 0) {
        // error.
      } else if (n < 26) {
        return 0x41 + n;
      } else if (n < 52) {
        return 0x61 + (n - 26);
      } else if (n < 62) {
        return 0x30 + (n - 52);
      } else if (n == 62) {
        return 0x2b;
      } else if (n == 63) {
        return 0x2f;
      }
      throw 'n:' + n;
    };

    _this.writeByte = function(n) {

      _buffer = (_buffer << 8) | (n & 0xff);
      _buflen += 8;
      _length += 1;

      while (_buflen >= 6) {
        writeEncoded(_buffer >>> (_buflen - 6) );
        _buflen -= 6;
      }
    };

    _this.flush = function() {

      if (_buflen > 0) {
        writeEncoded(_buffer << (6 - _buflen) );
        _buffer = 0;
        _buflen = 0;
      }

      if (_length % 3 != 0) {
        // padding
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += '=';
        }
      }
    };

    _this.toString = function() {
      return _base64;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64DecodeInputStream
  //---------------------------------------------------------------------

  var base64DecodeInputStream = function(str) {

    var _str = str;
    var _pos = 0;
    var _buffer = 0;
    var _buflen = 0;

    var _this = {};

    _this.read = function() {

      while (_buflen < 8) {

        if (_pos >= _str.length) {
          if (_buflen == 0) {
            return -1;
          }
          throw 'unexpected end of file./' + _buflen;
        }

        var c = _str.charAt(_pos);
        _pos += 1;

        if (c == '=') {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/) ) {
          // ignore if whitespace.
          continue;
        }

        _buffer = (_buffer << 6) | decode(c.charCodeAt(0) );
        _buflen += 6;
      }

      var n = (_buffer >>> (_buflen - 8) ) & 0xff;
      _buflen -= 8;
      return n;
    };

    var decode = function(c) {
      if (0x41 <= c && c <= 0x5a) {
        return c - 0x41;
      } else if (0x61 <= c && c <= 0x7a) {
        return c - 0x61 + 26;
      } else if (0x30 <= c && c <= 0x39) {
        return c - 0x30 + 52;
      } else if (c == 0x2b) {
        return 62;
      } else if (c == 0x2f) {
        return 63;
      } else {
        throw 'c:' + c;
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // gifImage (B/W)
  //---------------------------------------------------------------------

  var gifImage = function(width, height) {

    var _width = width;
    var _height = height;
    var _data = new Array(width * height);

    var _this = {};

    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };

    _this.write = function(out) {

      //---------------------------------
      // GIF Signature

      out.writeString('GIF87a');

      //---------------------------------
      // Screen Descriptor

      out.writeShort(_width);
      out.writeShort(_height);

      out.writeByte(0x80); // 2bit
      out.writeByte(0);
      out.writeByte(0);

      //---------------------------------
      // Global Color Map

      // black
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0x00);

      // white
      out.writeByte(0xff);
      out.writeByte(0xff);
      out.writeByte(0xff);

      //---------------------------------
      // Image Descriptor

      out.writeString(',');
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);

      //---------------------------------
      // Local Color Map

      //---------------------------------
      // Raster Data

      var lzwMinCodeSize = 2;
      var raster = getLZWRaster(lzwMinCodeSize);

      out.writeByte(lzwMinCodeSize);

      var offset = 0;

      while (raster.length - offset > 255) {
        out.writeByte(255);
        out.writeBytes(raster, offset, 255);
        offset += 255;
      }

      out.writeByte(raster.length - offset);
      out.writeBytes(raster, offset, raster.length - offset);
      out.writeByte(0x00);

      //---------------------------------
      // GIF Terminator
      out.writeString(';');
    };

    var bitOutputStream = function(out) {

      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;

      var _this = {};

      _this.write = function(data, length) {

        if ( (data >>> length) != 0) {
          throw 'length over';
        }

        while (_bitLength + length >= 8) {
          _out.writeByte(0xff & ( (data << _bitLength) | _bitBuffer) );
          length -= (8 - _bitLength);
          data >>>= (8 - _bitLength);
          _bitBuffer = 0;
          _bitLength = 0;
        }

        _bitBuffer = (data << _bitLength) | _bitBuffer;
        _bitLength = _bitLength + length;
      };

      _this.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };

      return _this;
    };

    var getLZWRaster = function(lzwMinCodeSize) {

      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;

      // Setup LZWTable
      var table = lzwTable();

      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i) );
      }
      table.add(String.fromCharCode(clearCode) );
      table.add(String.fromCharCode(endCode) );

      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);

      // clear code
      bitOut.write(clearCode, bitLength);

      var dataIndex = 0;

      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;

      while (dataIndex < _data.length) {

        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;

        if (table.contains(s + c) ) {

          s = s + c;

        } else {

          bitOut.write(table.indexOf(s), bitLength);

          if (table.size() < 0xfff) {

            if (table.size() == (1 << bitLength) ) {
              bitLength += 1;
            }

            table.add(s + c);
          }

          s = c;
        }
      }

      bitOut.write(table.indexOf(s), bitLength);

      // end code
      bitOut.write(endCode, bitLength);

      bitOut.flush();

      return byteOut.toByteArray();
    };

    var lzwTable = function() {

      var _map = {};
      var _size = 0;

      var _this = {};

      _this.add = function(key) {
        if (_this.contains(key) ) {
          throw 'dup key:' + key;
        }
        _map[key] = _size;
        _size += 1;
      };

      _this.size = function() {
        return _size;
      };

      _this.indexOf = function(key) {
        return _map[key];
      };

      _this.contains = function(key) {
        return typeof _map[key] != 'undefined';
      };

      return _this;
    };

    return _this;
  };

  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y) );
      }
    }

    var b = byteArrayOutputStream();
    gif.write(b);

    var base64 = base64EncodeOutputStream();
    var bytes = b.toByteArray();
    for (var i = 0; i < bytes.length; i += 1) {
      base64.writeByte(bytes[i]);
    }
    base64.flush();

    return 'data:image/gif;base64,' + base64;
  };

  //---------------------------------------------------------------------
  // returns qrcode function.

  return qrcode;
}();

// multibyte support
!function() {

  qrcode.stringToBytesFuncs['UTF-8'] = function(s) {
    // http://stackoverflow.com/questions/18729405/how-to-convert-utf8-string-to-byte-array
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i=0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 0x80) utf8.push(charcode);
        else if (charcode < 0x800) {
          utf8.push(0xc0 | (charcode >> 6),
              0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
          utf8.push(0xe0 | (charcode >> 12),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
        // surrogate pair
        else {
          i++;
          // UTF-16 encodes 0x10000-0x10FFFF by
          // subtracting 0x10000 and splitting the
          // 20 bits of 0x0-0xFFFFF into two halves
          charcode = 0x10000 + (((charcode & 0x3ff)<<10)
            | (str.charCodeAt(i) & 0x3ff));
          utf8.push(0xf0 | (charcode >>18),
              0x80 | ((charcode>>12) & 0x3f),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };

}();

(function (factory) {
  if (typeof define === 'function' && define.amd) {
      define([], factory);
  } else if (typeof exports === 'object') {
      module.exports = factory();
  }
}(function () {
    return qrcode;
}));

try{qrcode.stringToBytes=qrcode.stringToBytesFuncs['UTF-8'];}catch(e){}
window.__QR_OFFLINE__=true;

/* ================= MAIN APP (extracted from single-file build) ================= */

/* ================= STATE (in-memory, this session only) ================= */
var P = function(n){ return Math.round(n*100); }; // rupees -> paise
var fmt = function(p){ return '₹' + (p/100).toLocaleString('en-IN',{minimumFractionDigits: (p%100?2:0), maximumFractionDigits:2}); };
var state = {
  biz:{ name:'Cafe Culture', owner:'Ritik Roushan', ownerPhone:'+91 98765 43210', email:'', phone:'+91 98765 43210', address:'12, MG Road, Sasaram, Bihar', gstin:'10ABCDE1234F1Z5', upi:'misterritik@fam', upiName:'Cafe Culture', taxPct:5, servicePct:0, currency:'INR' },
  plan:{ name:'Growth', price:699, trialDay:1 },
  seq:{ order:1001, inv:501 },
  categories:['Coffee','Tea','Snacks','Bakery','Desserts'],
  products:[
    {id:'p1',name:'Cappuccino',cat:'Coffee',emoji:'☕',veg:true,base:150,variants:{Regular:0,Large:40},recipe:{'Coffee Beans':18,'Milk':150,'Sugar':8,'Cup':1}},
    {id:'p2',name:'Cafe Latte',cat:'Coffee',emoji:'🥛',veg:true,base:170,variants:{Regular:0,Large:50},recipe:{'Coffee Beans':18,'Milk':180,'Sugar':8,'Cup':1}},
    {id:'p3',name:'Cold Coffee',cat:'Coffee',emoji:'🧋',veg:true,base:180,variants:{Regular:0,Large:60},recipe:{'Coffee Beans':20,'Milk':120,'Sugar':15,'Cup':1}},
    {id:'p4',name:'Masala Tea',cat:'Tea',emoji:'🍵',veg:true,base:60,variants:{Regular:0,Large:20},recipe:{'Tea Leaves':5,'Milk':80,'Sugar':10,'Cup':1}},
    {id:'p5',name:'Veg Sandwich',cat:'Snacks',emoji:'🥪',veg:true,base:120,variants:{Regular:0,Cheese:40},recipe:{'Bread':2,'Cheese':20,'Packaging':1}},
    {id:'p6',name:'Chicken Burger',cat:'Snacks',emoji:'🍔',veg:false,base:160,variants:{Regular:0,Cheese:40},recipe:{'Packaging':1,'Cheese':20}},
    {id:'p7',name:'Croissant',cat:'Bakery',emoji:'🥐',veg:true,base:90,variants:{Regular:0,Butter:20},recipe:{'Flour':60,'Packaging':1}},
    {id:'p8',name:'Choco Lava Cake',cat:'Desserts',emoji:'🍫',veg:true,base:110,variants:{Regular:0},recipe:{'Cocoa':15,'Sugar':20,'Packaging':1}}
  ],
  ingredients:[
    {name:'Milk',qty:5000,unit:'ml',reorder:1000,costPer:0.06},
    {name:'Coffee Beans',qty:2000,unit:'g',reorder:400,costPer:1.2},
    {name:'Sugar',qty:3000,unit:'g',reorder:500,costPer:0.05},
    {name:'Tea Leaves',qty:800,unit:'g',reorder:200,costPer:0.8},
    {name:'Cup',qty:120,unit:'pc',reorder:30,costPer:4},
    {name:'Bread',qty:40,unit:'slice',reorder:12,costPer:6},
    {name:'Cheese',qty:600,unit:'g',reorder:150,costPer:0.55},
    {name:'Flour',qty:2500,unit:'g',reorder:600,costPer:0.06},
    {name:'Cocoa',qty:300,unit:'g',reorder:100,costPer:0.9},
    {name:'Packaging',qty:90,unit:'pc',reorder:25,costPer:6}
  ],
  tables:[{n:'T1',seats:2},{n:'T2',seats:4},{n:'T3',seats:4},{n:'T4',seats:6},{n:'T5',seats:2},{n:'T6',seats:8}],
  orders:[], payments:[], movements:[], customers:[
    {name:'Walk-in Guest',phone:'',points:0,visits:0,spent:0}
  ],
  suppliers:[{name:'Fresh Dairy Co.',phone:'+91 90000 11111',balance:0},{name:'BeanWorks Roasters',phone:'+91 90000 22222',balance:0}],
  purchases:[], expenses:[{label:'Milk delivery (sample day)',amount:850,date:'Today'}],
  staff:[{name:'Owner (You)',role:'Owner'},{name:'Priya',role:'Cashier'},{name:'Arjun',role:'Kitchen'},{name:'Ravi',role:'Waiter'}],
  branches:[{name:'Main Outlet — Sasaram',sales:0},{name:'Branch 2 — (add in Branches)',sales:0}],
  subRequests:[],
  auditLogs:[{action:'Workspace opened', when:'Session start'}],
  tickets:[]
};
/* Admin Panel removed — owner controls live in Settings now. */
var PROD_IMG={'p1':'assets/gallery-1.webp','p2':'assets/gallery-1.webp','p3':'assets/gallery-3.webp','p4':'assets/gallery-1.webp','p5':'assets/gallery-3.webp','p6':'assets/gallery-3.webp','p7':'assets/gallery-2.webp','p8':'assets/gallery-3.webp'};
function prodImg(p){ return p.img || PROD_IMG[p.id] || ''; }
function prodImgHTML(p, cls){
  var im = prodImg(p);
  if(im) return '<img class="'+cls+'" src="'+im+'" alt="'+esc(p.name)+'" loading="lazy">';
  return '<span class="prodnoimg" aria-label="'+esc(p.name)+'">'+p.emoji+'</span>';
}
var cart = []; // {pid, name, variant, price(paise), qty, note}
var posFilter='All', currentInvoice=null, lang='en';

function ing(name){ return state.ingredients.find(function(i){return i.name===name;}); }
function prodCost(p){ var c=0; for(var k in p.recipe){ var i=ing(k); if(i) c += p.recipe[k]*i.costPer; } return c; }
function tableStatus(n){ var o=state.orders.find(function(x){return x.table===n && ['New','Accepted','Preparing','Ready','Served'].indexOf(x.status)>=0;}); return o?o.status:null; }
function todaySales(){ return state.orders.filter(function(o){return o.status!=='Cancelled';}).reduce(function(s,o){return s+o.total;},0); }
var __toastTimer=null;
function hideToast(){ var t=document.getElementById('toast'); if(__toastTimer){ clearTimeout(__toastTimer); __toastTimer=null; } if(t) t.classList.remove('show'); }
function toast(msg){ var t=document.getElementById('toast'); if(!t) return; if(__toastTimer){ clearTimeout(__toastTimer); __toastTimer=null; } t.textContent=msg; t.classList.add('show'); __toastTimer=setTimeout(function(){ __toastTimer=null; t.classList.remove('show'); },1000); }
/* Lamba toast — permission jaise zaroori message ke liye, jo 1 second me gayab na ho */
function toastLong(msg, ms){ var t=document.getElementById('toast'); if(!t) return; if(__toastTimer){ clearTimeout(__toastTimer); __toastTimer=null; } t.textContent=msg; t.classList.add('show'); __toastTimer=setTimeout(function(){ __toastTimer=null; t.classList.remove('show'); }, ms||6000); }
/* Rate-limit guard: double-click / repeated submit rokta hai (client-side throttling) */
var __actionLock={};
function onceGuard(key, ms){ var now=Date.now(), wait=ms||3000; if(__actionLock[key] && (now-__actionLock[key])<wait){ toast('Thoda rukho — pehli request chal rahi hai.'); return false; } __actionLock[key]=now; return true; }
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
function upiString(amountPaise, ref){
  var b=state.biz;
  var s='upi://pay?pa='+encodeURIComponent(b.upi)+'&pn='+encodeURIComponent(b.upiName||b.name)+'&cu=INR';
  if(amountPaise) s+='&am='+(amountPaise/100).toFixed(2);
  if(ref) s+='&tn='+encodeURIComponent(ref);
  return s;
}
function menuUrl(table){ return 'https://cafeos.live/menu/cafe-culture' + (table?('?table='+encodeURIComponent(table)):''); }
function makeQRObj(text){
  if(typeof qrcode==='undefined') throw new Error('QR engine missing');
  try{ qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']; }catch(e){}
  var qr = qrcode(0, 'M');
  qr.addData(String(text));
  qr.make();
  return qr;
}
function paintQR(canvas, text, size){
  var qr = makeQRObj(text);
  var count = qr.getModuleCount();
  var quiet = 2;
  var total = count + quiet*2;
  var px = size || 220;
  canvas.width = px; canvas.height = px;
  var ctx = canvas.getContext('2d');
  if(!ctx) return qr;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0,0,px,px);
  var cell = px / total;
  ctx.fillStyle = '#111111';
  for(var r=0;r<count;r++){ for(var c=0;c<count;c++){ if(qr.isDark(r,c)){ ctx.fillRect(Math.floor((c+quiet)*cell), Math.floor((r+quiet)*cell), Math.ceil(cell), Math.ceil(cell)); } } }
  canvas.setAttribute('data-qr-text', String(text));
  canvas.setAttribute('data-qr-modules', String(count));
  return qr;
}
function drawQR(canvas, text, size){
  if(!canvas||!text) return;
  try{ paintQR(canvas, text, size||220); var st=document.getElementById('qrLiveStatus'); if(st){ st.innerHTML='\u25cf LIVE \u00b7 Offline QR ready \u00b7 Last: '+esc(String(text).slice(0,64))+(String(text).length>64?'\u2026':''); } }
  catch(e){ var ctx=canvas.getContext('2d'); if(ctx){ var px=size||220; canvas.width=px; canvas.height=px; ctx.fillStyle='#fff'; ctx.fillRect(0,0,px,px); ctx.fillStyle='#b00020'; ctx.font='bold 13px sans-serif'; ctx.textAlign='center'; ctx.fillText('Text too long for QR', px/2, px/2-6); ctx.font='11px sans-serif'; ctx.fillText('Shorter text try karo', px/2, px/2+12); } }
}
function qrPNG(text, cb){
  try{ var tmp=document.createElement('canvas'); paintQR(tmp, text, 720); cb(tmp.toDataURL('image/png')); }
  catch(e){ toast('QR PNG nahi ban paya — text bahut lamba hai.'); }
}
function qrSVG(text, cb){
  try{ var qr=makeQRObj(text); cb(qr.createSvgTag({cellSize:8, margin:16, scalable:true})); }
  catch(e){ toast('QR SVG nahi ban paya — text bahut lamba hai.'); }
}
function testQREngine(){
  try{ var t=document.createElement('canvas'); paintQR(t,'upi://pay?pa=test@upi&pn=Test&am=1.00&cu=INR',120); return t.getAttribute('data-qr-modules')!==null; }catch(e){ return false; }
}
function download(url, name){ var a=document.createElement('a'); a.href=url; a.download=name; document.body.appendChild(a); a.click(); a.remove(); }
function downloadText(text, name, type){ var b=new Blob([text],{type:type||'text/plain'}); var u=URL.createObjectURL(b); download(u,name); setTimeout(function(){URL.revokeObjectURL(u);},800); }

/* ================= NAV ================= */
var MODULES=[
 ['overview','Overview','▦'],['pos','POS & Billing','🧾'],['orders','Orders','📋'],['kitchen','Kitchen Display','👨‍🍳'],
 ['tables','Table Management','🪑'],['menu','QR Menu (Customer)','📖'],['qr','QR Code Generator','▦'],
 ['products','Products & Categories','🍽'],['inventory','Inventory','📦'],['recipes','Recipe Costing','🧮'],
 ['suppliers','Suppliers','🚚'],['purchases','Purchases','🧾'],['customers','Customers','👥'],['loyalty','Loyalty Program','⭐'],
 ['staff','Staff Management','🧑‍💼'],['expenses','Expenses','💸'],['analytics','Analytics & Reports','📊'],
 ['ai','AI Cafe Assistant','🤖'],['branches','Branch Management','🏬'],['payments','Payment Management','💳'],
 ['subscription','Subscription','👑'],['settings','Settings','⚙']
];
var currentModule='overview';
function buildNav(){
  document.getElementById('sideNav').innerHTML = MODULES.map(function(m){
    return '<button class="navbtn'+(m[0]===currentModule?' on':'')+'" onclick="showModule(\''+m[0]+'\')"><span>'+m[2]+'</span><span class="nl">'+m[1]+'</span></button>';
  }).join('');
  document.querySelectorAll('#mobileBar button[data-mod]').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-mod')===currentModule); });
  var mg=document.getElementById('moreGrid');
  if(mg) mg.innerHTML = MODULES.map(function(m){ return '<button class="btn" style="justify-content:flex-start" onclick="closeModal(\'moreModal\');showModule(\''+m[0]+'\')">'+m[2]+' '+m[1]+'</button>'; }).join('');
}
function openMore(){ buildNav(); document.getElementById('moreModal').classList.add('open'); }
function logAudit(action){ state.auditLogs.unshift({action:action, when:new Date().toLocaleString('en-IN')}); }
function openApp(mod){
  document.getElementById('landingView').style.display='none';
  document.getElementById('appView').style.display='block';
  showModule(mod||'overview'); window.scrollTo(0,0);
}
function backToSite(){
  document.getElementById('appView').style.display='none';
  document.getElementById('landingView').style.display='block'; window.scrollTo(0,0);
}
function choosePlan(name, price){
  state.plan={name:name, price:price, trialDay:1};
  state.subRequests.push({plan:name, amount:P(price), status:'Trial started — payment due at trial end', when:new Date().toLocaleString('en-IN')});
  openApp('subscription'); toast('7-day free trial started on the '+name+' plan. No payment is taken during the trial.');
}
function toggleLang(){
  lang = lang==='en'?'hi':'en';
  document.querySelectorAll('[data-en]').forEach(function(el){ el.textContent = el.getAttribute('data-'+lang); });
  document.getElementById('langBtn').textContent = lang==='en'?'EN / हिंदी':'हिंदी / EN';
}
function closeModal(id){ document.getElementById(id).classList.remove('open'); }
function animateCounters(scope){
  var els=(scope||document).querySelectorAll('.count-num');
  els.forEach(function(el){
    var target=parseFloat(el.getAttribute('data-count'))||0;
    var money=el.getAttribute('data-money')==='1';
    var start=null, dur=1100;
    function step(ts){ if(!start) start=ts; var p=Math.min(1,(ts-start)/dur); var eased=1-Math.pow(1-p,3); var val=target*eased;
      el.textContent= money ? ('₹'+val.toLocaleString('en-IN',{maximumFractionDigits: val%1?2:0, minimumFractionDigits:0})) : Math.round(val).toLocaleString('en-IN');
      if(p<1) requestAnimationFrame(step); else el.textContent= money ? fmt(Math.round(target*100)) : Math.round(target).toLocaleString('en-IN');
    }
    requestAnimationFrame(step);
  });
}
function forceReveal(){ document.querySelectorAll('.reveal').forEach(function(el){ el.classList.add('in'); el.style.opacity='1'; el.style.visibility='visible'; }); }
function initReveal(){
  var els=document.querySelectorAll('.reveal');
  if(!('IntersectionObserver' in window)){ forceReveal(); return; }
  var io=new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } }); },{threshold:.05,rootMargin:'0px 0px 8% 0px'});
  els.forEach(function(el){
    var r=el.getBoundingClientRect();
    if(r.top < window.innerHeight && r.bottom > 0){ el.classList.add('in'); } else { io.observe(el); }
  });
  setTimeout(forceReveal,1200);
  setTimeout(forceReveal,2500);
}
function copyText(txt){
  if(navigator.clipboard&&navigator.clipboard.writeText){ navigator.clipboard.writeText(txt).then(function(){ toast('Copied! Ab kahin bhi paste karke bhej sakte ho.'); }); }
  else { var ta=document.createElement('textarea'); ta.value=txt; document.body.appendChild(ta); ta.select(); try{document.execCommand('copy'); toast('Copied!');}catch(e){ toast(txt); } ta.remove(); }
}
function drawCustomQR(){
  var t=(document.getElementById('customQrText')||{}).value||menuUrl('');
  var c=document.getElementById('qrCustom'); if(c) drawQR(c,t,220);
  var wa=document.getElementById('waCustom'); if(wa) wa.href='https://wa.me/?text='+encodeURIComponent('QR / Link: '+t);
}
function showModule(id){
  currentModule=id; buildNav();
  var M=document.getElementById('mainArea');
  var fn = RENDER[id] || RENDER.overview;
  M.innerHTML = fn();
  M.classList.remove('main-anim'); void M.offsetWidth; M.classList.add('main-anim');
  if(id==='qr'){ afterQR(); setTimeout(function(){ drawCustomQR(); initTableLinkQR(); },60); }
  if(id==='menu') afterMenu();
  if(typeof startTimerTick==='function') startTimerTick();
  if(typeof updateGoogleUI==='function') setTimeout(updateGoogleUI, 10);
  setTimeout(function(){ animateCounters(M); },30);
  window.scrollTo(0,0);
}
function head(t, sub){ return '<h2>'+t+'</h2><p class="mut small" style="margin:0 0 14px">'+sub+'</p>'; }

/* ================= ORDER ENGINE ================= */
function calcTotals(lines, discountPct){
  var sub = lines.reduce(function(s,l){ return s + l.price*l.qty; },0);
  var disc = Math.round(sub*(discountPct||0)/100);
  var taxable = sub - disc;
  var tax = Math.round(taxable * state.biz.taxPct/100);
  var svc = Math.round(taxable * state.biz.servicePct/100);
  return { sub:sub, disc:disc, tax:tax, svc:svc, total: taxable+tax+svc };
}
function deductStock(order){
  if(order.stockDeducted) return;
  order.items.forEach(function(it){
    var p = state.products.find(function(x){return x.id===it.pid;});
    if(!p) return;
    for(var k in p.recipe){
      var need = p.recipe[k]*it.qty, i = ing(k);
      if(i){ i.qty = Math.max(0, i.qty-need); state.movements.unshift({item:k, change:-need, unit:i.unit, reason:'Order '+order.num, when:'Just now'}); }
    }
  });
  order.stockDeducted = true;
}
function createOrder(opts){
  var t = calcTotals(opts.items, opts.discountPct||0);
  var order = {
    id:'o'+Date.now(), num:'ORD-'+(state.seq.order++), inv:'INV-'+(state.seq.inv++),
    items:opts.items, type:opts.type||'Dine-in', table:opts.table||'', customer:opts.customer||'Walk-in Guest',
    status:'New', source:opts.source||'POS', discountPct:opts.discountPct||0,
    sub:t.sub, disc:t.disc, tax:t.tax, svc:t.svc, total:t.total,
    payments:[], payStatus:'Unpaid', stockDeducted:false, when:new Date()
  };
  state.orders.unshift(order);
  if(order.type==='Dine-in' && order.table){ /* table occupancy derived from order */ }
  return order;
}
function orderPaidPaise(o){ return o.payments.filter(function(p){return p.status!=='Failed';}).reduce(function(s,p){return s+p.amount;},0); }
function refreshPayStatus(o){
  var paid = orderPaidPaise(o);
  var verified = o.payments.filter(function(p){return p.status==='Verified';}).reduce(function(s,p){return s+p.amount;},0);
  if(paid<=0) o.payStatus='Unpaid';
  else if(verified>=o.total) o.payStatus='Paid';
  else if(paid>=o.total) o.payStatus='Paid — pending verification';
  else o.payStatus='Partially paid';
}
function completeOrder(id){
  var o = state.orders.find(function(x){return x.id===id;}); if(!o) return;
  o.status='Completed'; deductStock(o); logAudit('Order '+o.num+' completed — stock deducted');
  var c = state.customers.find(function(x){return x.name===o.customer;});
  if(c){ c.visits++; c.spent+=o.total; c.points += Math.floor(o.total/10000)*10; }
  toast('Order '+o.num+' completed. Stock deducted once, per recipe.');
  showModule(currentModule);
}
function setStatus(id, st){
  var o = state.orders.find(function(x){return x.id===id;}); if(!o) return;
  o.status=st; if(st==='Completed') deductStock(o);
  toast(o.num+' → '+st); showModule(currentModule);
}
function cancelOrder(id){
  var o = state.orders.find(function(x){return x.id===id;}); if(!o) return;
  o.status='Cancelled'; toast(o.num+' cancelled.'); showModule(currentModule);
}

/* ================= INVOICE ================= */
function openInvoice(id){
  currentInvoice = state.orders.find(function(x){return x.id===id;});
  if(!currentInvoice) return;
  renderInvoice(currentInvoice);
  document.getElementById('invoiceModal').classList.add('open');
  document.getElementById('invQrDl').onclick=function(){ qrPNG(upiString(currentInvoice.total, currentInvoice.num), function(u){ download(u,'bill-qr-'+currentInvoice.num+'.png'); }); };
}
function renderInvoice(o){
  var f = document.getElementById('invFormat').value;
  var box = document.getElementById('receiptBox');
  box.style.maxWidth = f==='58'?'250px':(f==='a4'?'640px':'330px'); box.style.margin='0 auto';
  var rows = o.items.map(function(it){ return '<div style="display:flex;justify-content:space-between"><span>'+esc(it.name)+(it.variant?' ('+esc(it.variant)+')':'')+' × '+it.qty+'</span><span>'+fmt(it.price*it.qty)+'</span></div>'; }).join('');
  var pays = o.payments.length? o.payments.map(function(p){ return '<div style="display:flex;justify-content:space-between"><span>'+p.method+'</span><span>'+fmt(p.amount)+' · '+p.status+'</span></div>'; }).join('') : '<div>Payment: '+o.payStatus+'</div>';
  if(f==='kot'){
    box.innerHTML = '<h4>KITCHEN TICKET</h4><div class="c">'+o.num+' · '+esc(o.type)+(o.table?' · Table '+esc(o.table):'')+'</div><hr>'+rows+'<hr><div class="c">Status: '+o.status+'</div>';
    return;
  }
  box.innerHTML =
    '<h4>'+esc(state.biz.name)+'</h4><div class="c">'+(state.biz.owner?'Owner: '+esc(state.biz.owner)+'<br>':'')+esc(state.biz.address)+'<br>'+esc(state.biz.phone)+(state.biz.gstin?'<br>GSTIN: '+esc(state.biz.gstin):'')+'</div><hr>'+
    '<div style="display:flex;justify-content:space-between"><span>'+o.inv+'</span><span>'+o.when.toLocaleString('en-IN')+'</span></div>'+
    '<div style="display:flex;justify-content:space-between"><span>Order '+o.num+'</span><span>'+esc(o.type)+(o.table?' · '+esc(o.table):'')+'</span></div><hr>'+
    rows+'<hr>'+
    '<div style="display:flex;justify-content:space-between"><span>Subtotal</span><span>'+fmt(o.sub)+'</span></div>'+
    (o.disc?'<div style="display:flex;justify-content:space-between"><span>Discount</span><span>−'+fmt(o.disc)+'</span></div>':'')+
    '<div style="display:flex;justify-content:space-between"><span>Tax ('+state.biz.taxPct+'%)</span><span>'+fmt(o.tax)+'</span></div>'+
    (o.svc?'<div style="display:flex;justify-content:space-between"><span>Service charge</span><span>'+fmt(o.svc)+'</span></div>':'')+
    '<div style="display:flex;justify-content:space-between;font-weight:700;font-size:14px"><span>TOTAL</span><span>'+fmt(o.total)+'</span></div><hr>'+
    pays+'<hr><div class="c">Scan to pay '+fmt(o.total)+' via UPI</div>'+
    '<div style="text-align:center;margin:8px 0"><canvas id="invQr" width="150" height="150" style="background:#fff"></canvas></div>'+
    '<div class="c">'+esc(state.biz.upi)+'<br>Ref: '+o.num+'<br>Thank you! Visit again.</div>';
  drawQR(document.getElementById('invQr'), upiString(o.total, o.num), 150);
}

/* ================= QR MODAL ================= */
function openQR(title, text){
  document.getElementById('qrModalTitle').textContent=title;
  document.getElementById('qrModalText').textContent=text;
  document.getElementById('qrModal').classList.add('open');
  drawQR(document.getElementById('qrBig'), text, 264);
  document.getElementById('qrDlPng').onclick=function(){ qrPNG(text,function(u){ download(u, title.replace(/\s+/g,'-')+'.png'); }); };
  document.getElementById('qrDlSvg').onclick=function(){ qrSVG(text,function(s){ downloadText(s, title.replace(/\s+/g,'-')+'.svg','image/svg+xml'); }); };
}

/* ================= RENDERERS ================= */
var RENDER = {
/* ---- Overview ---- */
overview: function(){
  var pend = state.orders.filter(function(o){return ['New','Accepted','Preparing'].indexOf(o.status)>=0;}).length;
  var low = state.ingredients.filter(function(i){return i.qty<=i.reorder;});
  var aov = state.orders.length? Math.round(todaySales()/state.orders.filter(function(o){return o.status!=='Cancelled';}).length):0;
  var cash = state.payments.filter(function(p){return p.method==='Cash';}).reduce(function(s,p){return s+p.amount;},0);
  var upi = state.payments.filter(function(p){return p.method==='UPI';}).reduce(function(s,p){return s+p.amount;},0);
  var pop = {};
  state.orders.forEach(function(o){ o.items.forEach(function(it){ pop[it.name]=(pop[it.name]||0)+it.qty; }); });
  var popRows = Object.keys(pop).sort(function(a,b){return pop[b]-pop[a];}).slice(0,5).map(function(k){
    var mx = Math.max.apply(null, Object.values(pop).concat([1]));
    return '<div class="bar-row"><span style="width:130px">'+esc(k)+'</span><div class="bar-track"><div class="bar-fill" style="width:'+Math.round(pop[k]/mx*100)+'%"></div></div><b>'+pop[k]+'</b></div>';
  }).join('') || '<p class="mut small">No sales yet — place your first POS order.</p>';
  var recent = state.orders.slice(0,5).map(function(o){ return '<tr><td class="mono">'+o.num+'</td><td>'+esc(o.type)+'</td><td>'+o.items.reduce(function(s,i){return s+i.qty;},0)+' items</td><td>'+fmt(o.total)+'</td><td><span class="tag '+(o.status==='Completed'?'green':o.status==='Cancelled'?'red':'amber')+'">'+o.status+'</span></td></tr>'; }).join('');
  return head('Overview','Live numbers from your orders, payments and stock in this session.')+
  '<div class="glass panel" id="googleAccountCard"><h3>👤 Google Account</h3><p class="small mut">Google se sign in karo — tumhara naam aur email yahan dikhega.</p><button class="btn red" onclick="googleLogin()">Sign in with Google</button></div>'+
  '<div class="kpis">'+
    '<div class="glass kpi"><div class="l">TODAY\'S SALES</div><div class="v count-num" data-count="'+(todaySales()/100)+'" data-money="1">₹0</div></div>'+
    '<div class="glass kpi"><div class="l">TOTAL ORDERS</div><div class="v count-num" data-count="'+state.orders.filter(function(o){return o.status!=='Cancelled';}).length+'">0</div></div>'+
    '<div class="glass kpi"><div class="l">AVG ORDER VALUE</div><div class="v count-num" data-count="'+(aov/100)+'" data-money="1">₹0</div></div>'+
    '<div class="glass kpi"><div class="l">PENDING ORDERS</div><div class="v count-num" data-count="'+pend+'">0</div></div></div>'+
  '<div class="grid g2"><div class="glass panel"><h3>Popular products</h3>'+popRows+'</div>'+
  '<div class="glass panel"><h3>Payment summary</h3><p class="small">Cash collected: <b>'+fmt(cash)+'</b><br>UPI recorded: <b>'+fmt(upi)+'</b></p>'+
  (low.length? '<h3 style="margin-top:14px">⚠ Low stock</h3>'+low.map(function(i){return '<p class="small" style="margin:4px 0">'+esc(i.name)+' — '+i.qty+' '+esc(i.unit)+' left (reorder at '+i.reorder+')</p>';}).join('') : '<p class="small mut">No low-stock alerts. 👍</p>')+'</div></div>'+
  '<div class="glass panel"><h3>Recent transactions</h3>'+(recent? '<div class="tblwrap"><table><tr><th>Order</th><th>Type</th><th>Items</th><th>Total</th><th>Status</th></tr>'+recent+'</table></div>' : '<div class="empty">No orders yet. Open POS &amp; Billing to place the first one.</div>')+'</div>';
},
/* ---- POS ---- */
pos: function(){
  var cats=['All'].concat(state.categories);
  var prods = state.products.filter(function(p){ return posFilter==='All'||p.cat===posFilter; });
  var t = calcTotals(cart, parseFloat((document.getElementById('discInp')||{}).value)||0);
  return head('POS & Billing','Search, tap to add, configure tax in Settings. Money is calculated in paise.')+
  '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">'+cats.map(function(c){ return '<button class="chip'+(c===posFilter?' on':'')+'" onclick="posFilter=\''+c+'\';showModule(\'pos\')">'+c+'</button>'; }).join('')+'</div>'+
  '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px"><button class="btn red" id="voiceBtn" onclick="startVoiceOrder()">🎙️ Voice Order</button><button class="btn" id="micTestBtn" onclick="testMic()">🎙️ Mic Test</button><button class="btn" onclick="repeatLastOrder()">🔁 Repeat Last Order</button><button class="btn" onclick="addBestseller()">⭐ Bestseller: '+esc((bestsellerProduct()||{}).name||'Cappuccino')+'</button></div>'+
  '<p class="tiny mut" style="margin:-4px 0 12px">🎙️ Voice: bolo "do cappuccino" ya "ek masala tea" — bolte hi bill me add ho jayega. Mic prompt na aaye to pehle <b>Mic Test</b> dabao, prompt me <b>Allow</b> karo, phir Voice Order dabao. 🔁 Repeat: pichhla order ek tap me wapas.</p>'+
  '<div class="posgrid"><div class="prodgrid">'+
    prods.map(function(p){ return '<button class="glass prod" onclick="addToCart(\''+p.id+'\')">'+prodImgHTML(p,'prodimg')+'<span class="em">'+p.emoji+'</span><b>'+esc(p.name)+'</b><span>'+(p.veg?'🟢 Veg':'🔴 Non-veg')+' · '+fmt(P(p.base))+'</span></button>'; }).join('')+
  '</div>'+
  '<div class="glass panel" style="margin:0"><h3>Current bill</h3>'+
    (cart.length? cart.map(function(l,i){ return '<div class="cartline"><span>'+esc(l.name)+' <span class="mut">('+esc(l.variant)+')</span><br><span class="mut">'+fmt(l.price)+' each</span></span><span><button class="qtybtn" onclick="chQty('+i+',-1)">−</button> <b>'+l.qty+'</b> <button class="qtybtn" onclick="chQty('+i+',1)">+</button><br><b>'+fmt(l.price*l.qty)+'</b></span></div>'; }).join('') : '<p class="mut small">Cart is empty. Tap a product to add it.</p>')+
    '<div class="rowflex" style="margin-top:12px"><div><label>Variant (last tapped item)</label><select id="varSel"><option>Regular</option><option>Large</option><option>Cheese</option><option>Butter</option></select></div>'+
    '<div><label>Discount %</label><input id="discInp" type="number" min="0" max="90" value="0" onchange="showModule(\'pos\')"></div></div>'+
    '<div class="rowflex" style="margin-top:10px"><div><label>Order type</label><select id="ordType"><option>Dine-in</option><option>Takeaway</option><option>Delivery</option></select></div>'+
    '<div><label>Table</label><select id="ordTable"><option value="">—</option>'+state.tables.map(function(tb){return '<option>'+tb.n+'</option>';}).join('')+'</select></div></div>'+
    '<div style="margin-top:12px"><div class="tot"><span>Subtotal</span><span>'+fmt(t.sub)+'</span></div>'+
    (t.disc?'<div class="tot"><span>Discount</span><span>−'+fmt(t.disc)+'</span></div>':'')+
    '<div class="tot"><span>Tax ('+state.biz.taxPct+'%)</span><span>'+fmt(t.tax)+'</span></div>'+
    (t.svc?'<div class="tot"><span>Service charge</span><span>'+fmt(t.svc)+'</span></div>':'')+
    '<div class="tot grand"><span>Total</span><span>'+fmt(t.total)+'</span></div></div>'+
    '<div class="rowflex" style="margin-top:12px"><div><label>Pay method 1</label><select id="payM1"><option>Cash</option><option>UPI</option><option>Card</option><option>Other</option></select></div>'+
    '<div><label>Amount 1 (₹, blank = full)</label><input id="payA1" type="number" min="0" placeholder="Full"></div></div>'+
    '<div class="rowflex" style="margin-top:8px"><div><label>Split: method 2 (optional)</label><select id="payM2"><option value="">—</option><option>Cash</option><option>UPI</option><option>Card</option></select></div>'+
    '<div><label>Amount 2 (₹)</label><input id="payA2" type="number" min="0"></div></div>'+
    '<p class="tiny mut">UPI payments are recorded as <b>Pending verification</b> — verify them later in Payments. Cash/card are recorded as received.</p>'+
    '<div class="rowflex"><button class="btn red" onclick="placeOrder()">Place Order → Kitchen</button><button class="btn" onclick="payWithRazorpayTest()">💳 Pay with Razorpay (Test)</button><button class="btn" onclick="payWithPhonePe()">📱 Pay with PhonePe (UPI)</button><button class="btn" onclick="cart=[];toast(\'Cart cleared / order held in memory cleared.\');showModule(\'pos\')">Clear</button></div>'+
    '<p class="tiny mut" style="margin-top:8px">💳 Razorpay (Test) — test payment, koi real money nahi kat-ta. 📱 PhonePe (UPI) — cafe ke UPI ID par PhonePe app se pay karo, amount pehle se bhara hoga; payment hone ke baad Payments me Mark Verified karo. Agar Razorpay load na ho to Cash / UPI se order karo.</p>'+
  '</div></div>';
},
/* ---- Orders ---- */
orders: function(){
  if(!state.orders.length) return head('Orders','Every order from POS and QR menu lands here.')+'<div class="empty">No orders yet.</div>';
  return head('Orders','Search, track status, record payments, print invoices with dynamic bill QR. ⏱ Timer har second update hota hai — 10 minute se purana order LATE ho jata hai.')+
  '<div class="glass panel"><div class="tblwrap"><table><tr><th>Order</th><th>Source</th><th>Type / Table</th><th>Items</th><th>Total</th><th>⏱ Age</th><th>Status</th><th>Payment</th><th>Actions</th></tr>'+
  state.orders.map(function(o){ return '<tr><td class="mono">'+o.num+'<br><span class="tiny mut">'+o.inv+'</span></td><td>'+o.source+'</td><td>'+esc(o.type)+(o.table?' · '+esc(o.table):'')+'</td><td>'+o.items.map(function(i){return esc(i.name)+' ×'+i.qty;}).join(', ')+'</td><td><b>'+fmt(o.total)+'</b></td><td><span class="ord-timer" data-when="'+orderAgeMs(o)+'">⏱ '+orderAgeText(orderAgeMs(o))+'</span></td><td><span class="tag '+(o.status==='Completed'?'green':o.status==='Cancelled'?'red':'amber')+'">'+o.status+'</span></td><td><span class="tag '+(o.payStatus==='Paid'?'green':o.payStatus==='Unpaid'?'grey':'amber')+'">'+o.payStatus+'</span></td>'+
  '<td style="white-space:nowrap"><button class="btn sm" onclick="openInvoice(\''+o.id+'\')">Invoice + QR</button> <button class="btn sm" onclick="sendBillWhatsApp(\''+o.id+'\')">💬 WhatsApp</button> '+(o.status!=='Completed'&&o.status!=='Cancelled'?'<button class="btn sm red" onclick="completeOrder(\''+o.id+'\')">Complete</button> <button class="btn sm" onclick="cancelOrder(\''+o.id+'\')">Cancel</button>':'')+'</td></tr>'; }).join('')+
  '</table></div></div>';
},
/* ---- Kitchen ---- */
kitchen: function(){
  var act = state.orders.filter(function(o){return ['New','Accepted','Preparing','Ready'].indexOf(o.status)>=0;});
  if(!act.length) return head('Kitchen Display','Live order cards for the kitchen team.')+'<div class="empty">No active kitchen orders. New POS / menu orders appear here instantly.</div>';
  var nxt={'New':'Accepted','Accepted':'Preparing','Preparing':'Ready','Ready':'Served'};
  var lbl={'New':'Accept','Accepted':'Start Preparing','Preparing':'Mark Ready','Ready':'Serve'};
  return head('Kitchen Display','Accept → Preparing → Ready → Served. ⏱ Timer har second live update hota hai — 10 minute se purana order LATE (laal) ho jata hai.')+
  '<div class="kds">'+act.map(function(o){ var ageMs=Date.now()-orderAgeMs(o); var late=ageMs>=10*60*1000;
    return '<div class="glass kcard'+(late?' late':'')+'"><div style="display:flex;justify-content:space-between"><b class="mono">'+o.num+'</b><span class="tag amber">'+o.status+'</span></div>'+
    '<p style="margin:6px 0"><span class="ord-timer'+(late?' late':'')+'" data-when="'+orderAgeMs(o)+'">⏱ '+orderAgeText(orderAgeMs(o))+(late?' · LATE':'')+'</span>'+(late?' <span class="tag red">Late — 10m+</span>':'')+'</p>'+
    '<p class="tiny mut" style="margin:4px 0">'+esc(o.type)+(o.table?' · Table '+esc(o.table):'')+' · Station: '+(o.items[0]&&o.items[0].cat==='Bakery'?'Bakery':'Main Kitchen / Coffee')+'</p><ul>'+
    o.items.map(function(i){return '<li>'+esc(i.name)+(i.variant?' ('+esc(i.variant)+')':'')+' × '+i.qty+'</li>';}).join('')+'</ul>'+
    '<button class="btn red sm" style="width:100%" onclick="setStatus(\''+o.id+'\',\''+nxt[o.status]+'\')">'+lbl[o.status]+'</button></div>'; }).join('')+'</div>';
},
/* ---- Tables ---- */
tables: function(){
  return head('Tables & Reservations','Live table status from open orders. Each table has its own QR for the digital menu.')+
  '<div class="tgrid">'+state.tables.map(function(tb){ var st=tableStatus(tb.n);
    return '<div class="glass tcard"><b>'+tb.n+'</b><span class="tiny mut">'+tb.seats+' seats</span><br><span class="tag '+(st?'amber':'green')+'" style="margin:8px 0;display:inline-block">'+(st?('Occupied · '+st):'Available')+'</span><br><button class="btn sm" onclick="openQR(\'Table '+tb.n+' QR\', menuUrl(\''+tb.n+'\'))">View QR</button> <button class="btn sm" onclick="showModule(\'menu\');setMenuTable(\''+tb.n+'\')">Open Menu</button><br><button class="btn sm red" style="margin-top:6px" onclick="editTable(\''+tb.n+'\')">✏️ Edit</button> <button class="btn sm" style="margin-top:6px" onclick="openLinkQR(\''+tb.n+'\')">🔗 Link se QR</button></div>'; }).join('')+'</div>'+
  '<div class="glass panel" style="margin-top:14px"><h3>Add a table</h3><div class="rowflex"><div><label>Table name</label><input id="ntName" placeholder="T7"></div><div><label>Seats</label><input id="ntSeats" type="number" value="4"></div><button class="btn red" onclick="addTable()">Add Table</button></div></div>';
},
/* ---- Public menu ---- */
menu: function(){
  return head('Digital Menu — '+esc(state.biz.name),'This is what guests see after scanning a table or menu QR. Orders go straight to the kitchen.')+
  '<div class="rowflex" style="margin-bottom:12px;max-width:560px"><div><label>Ordering for</label><select id="menuTable"><option value="">Takeaway</option>'+state.tables.map(function(t){return '<option value="'+esc(t.n)+'">Table '+esc(t.n)+'</option>';}).join('')+'</select></div>'+
  '<div><label>Your name (optional)</label><input id="menuCust" placeholder="Guest"></div></div>'+
  '<div class="prodgrid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">'+
  state.products.map(function(p){ return '<div class="glass prod" style="cursor:default">'+prodImgHTML(p,'menuimg')+'<span class="em">'+p.emoji+'</span><b>'+esc(p.name)+'</b><span>'+(p.veg?'🟢 Veg':'🔴 Non-veg')+' · '+esc(p.cat)+'<br><b style="color:#fff">'+fmt(P(p.base))+'</b></span><br><button class="btn sm red" style="margin-top:8px" onclick="menuAdd(\''+p.id+'\')">Add +</button></div>'; }).join('')+'</div>'+
  '<div class="glass panel" style="margin-top:14px"><h3>Your order <span class="mut" id="menuCartInfo"></span></h3><div id="menuCart"></div>'+
  '<button class="btn red" onclick="menuPlace()">Place Order → Kitchen</button></div>';
},
/* ---- QR Center ---- */
qr: function(){
  var b=state.biz;
  return head('QR Code Generator','Dynamic QR ab 100% offline chalta hai — internet ho ya na ho, QR turant banta hai. Amount type karte hi QR live badal jata hai.')+
  '<div style="margin-bottom:14px"><span class="qr-live-pill" id="qrLiveStatus">● LIVE · Offline QR ready</span> <span class="tag green" style="margin-left:6px">No CDN · No internet needed</span> <span class="tag grey" style="margin-left:6px">UPI: '+esc(b.upi)+'</span></div>'+
  '<div class="glass panel" style="border-color:rgba(241,43,61,.55);box-shadow:0 0 34px rgba(241,43,61,.16)"><h3 style="font-size:19px">💳 Dynamic UPI QR Generator — Bill ke liye</h3>'+
  '<p class="small mut" style="margin-top:-4px">Amount ya reference badlo — neeche wala QR <b style="color:#fff">usi second regenerate</b> ho jata hai. Yehi QR har invoice par bhi auto-print hota hai. Payment hamesha “Pending verification” rehta hai jab tak bank app mein confirm na karo.</p>'+
  '<div class="qr-hero"><div style="text-align:center"><span class="bigbox"><canvas id="qrBillHero" width="260" height="260"></canvas></span><p class="tiny" style="margin:10px 0 0">Pay <b id="qrAmtShow" style="font-size:16px;color:#fff">₹399</b> · Ref: <b id="qrRefShow">ORD-1001</b><br><span class="mut">To: '+esc(b.upiName||b.name)+' · '+esc(b.upi)+'</span></p></div>'+
  '<div><label>Amount (₹) — type karte hi QR badlega</label><input id="qrAmt" type="number" min="0" value="399" oninput="afterQR()" style="font-size:20px;font-weight:800;min-height:52px">'+
  '<div class="amtchips"><button data-amt="99" onclick="setQrAmt(99)">₹99</button><button data-amt="199" onclick="setQrAmt(199)">₹199</button><button data-amt="299" onclick="setQrAmt(299)">₹299</button><button class="on" data-amt="399" onclick="setQrAmt(399)">₹399</button><button data-amt="499" onclick="setQrAmt(499)">₹499</button><button data-amt="999" onclick="setQrAmt(999)">₹999</button></div>'+
  '<label>Reference / Order No.</label><input id="qrRef" value="ORD-1001" oninput="afterQR()">'+
  '<p class="tiny mut mono" id="qrBillTxt2" style="word-break:break-all;margin:10px 0"></p>'+
  '<div class="rowflex"><button class="btn red" onclick="afterQR();toast(\'Dynamic QR regenerate ho gaya ✓ Amount: \'+fmt(P(parseFloat(document.getElementById(\'qrAmt\').value)||0)))">↻ Generate QR</button><button class="btn" onclick="dlQR(\'qrBillHero\',upiString(P(parseFloat(document.getElementById(\'qrAmt\').value)||0),document.getElementById(\'qrRef\').value),\'dynamic-bill-qr\')">⬇ PNG</button><button class="btn" onclick="svgQR(upiString(P(parseFloat(document.getElementById(\'qrAmt\').value)||0),document.getElementById(\'qrRef\').value),\'dynamic-bill-qr\')">⬇ SVG</button><button class="btn" onclick="copyText(upiString(P(parseFloat(document.getElementById(\'qrAmt\').value)||0),document.getElementById(\'qrRef\').value))">📋 Copy UPI Text</button></div>'+
  '<p class="tiny mut" style="margin-top:10px">Phone se scan karke test karo: GPay / PhonePe / Paytm mein exact amount aur Cafe Culture naam dikhna chahiye. QR banna = payment success nahi hai.</p></div></div></div>'+
  '<div class="grid g2">'+
  '<div class="glass panel"><h3>🧾 Bill QR (Compact)</h3><p class="small mut">Upar wale generator ka chhota preview — dono hamesha sync mein rehte hain.</p>'+
  '<div style="text-align:center;margin:14px 0"><span class="qrbox"><canvas id="qrBill" width="200" height="200"></canvas></span><p class="tiny mut mono" id="qrBillTxt" style="word-break:break-all"></p></div>'+
  '<div class="rowflex"><button class="btn red" onclick="dlQR(\'qrBill\',upiString(P(parseFloat(document.getElementById(\'qrAmt\').value)||0),document.getElementById(\'qrRef\').value),\'bill-qr\')">⬇ PNG</button><button class="btn" onclick="svgQR(upiString(P(parseFloat(document.getElementById(\'qrAmt\').value)||0),document.getElementById(\'qrRef\').value),\'bill-qr\')">⬇ SVG</button></div></div>'+
  '<div class="glass panel"><h3>📖 Digital Menu QR</h3><p class="small mut">One QR for your public menu. Menu content can change — the QR destination stays the same.</p>'+
  '<div style="text-align:center;margin:14px 0"><span class="qrbox"><canvas id="qrMenu" width="200" height="200"></canvas></span><p class="tiny mut mono">'+menuUrl('')+'</p></div>'+
  '<div class="rowflex"><button class="btn red" onclick="dlQR(\'qrMenu\',menuUrl(\'\'),\'menu-qr\')">⬇ PNG</button><button class="btn" onclick="svgQR(menuUrl(\'\'),\'menu-qr\')">⬇ SVG</button><button class="btn" onclick="showModule(\'menu\')">Preview Menu</button></div></div></div>'+
  '<div class="glass panel"><h3>🪑 Table QR Codes</h3><p class="small mut">A unique QR per table — the table is auto-selected when a guest orders. Download individually, in bulk, or print table cards.</p>'+
  '<div class="tgrid">'+state.tables.map(function(tb){ return '<div class="tcard glass"><b>'+tb.n+'</b><br><span class="qrbox" style="padding:8px;margin:8px 0"><canvas class="tqr" data-t="'+tb.n+'" width="110" height="110"></canvas></span><br><button class="btn sm" onclick="dlTableQR(\''+tb.n+'\')">⬇ PNG</button> <button class="btn sm" onclick="openQR(\'Table '+tb.n+'\',menuUrl(\''+tb.n+'\'))">Enlarge</button></div>'; }).join('')+'</div>'+
  '<div class="rowflex" style="margin-top:14px"><button class="btn red" onclick="bulkTableQR()">⬇ Bulk Download All Table QRs</button><button class="btn" onclick="showModule(\'menu\')">Preview Guest Menu</button></div></div>'+
  '<div class="glass panel" style="border-color:rgba(241,43,61,.45)"><h3>🔗 Table QR — Koi Bhi Link Paste Karo</h3><p class="small mut">Kisi ka bhi link copy karke paste karo (apna menu link, Instagram, Google review, WhatsApp — kuch bhi) — neeche QR <b style="color:#fff">type/paste karte hi turant</b> usi link ka ban jayega. Table chuno to us table ke card par bhi yahi link use hoga.</p>'+
  '<div class="linkqr-live"><div style="flex:1;min-width:230px"><label>Table chuno</label><select id="tlTable" onchange="tableLinkPreset()">'+state.tables.map(function(t){return '<option value="'+esc(t.n)+'">Table '+esc(t.n)+'</option>';}).join('')+'</select>'+
  '<label style="margin-top:10px">Link paste karo</label><input id="tlInput" placeholder="https://…" oninput="drawTableLinkQR()">'+
  '<div class="rowflex" style="margin-top:12px"><button class="btn red" onclick="dlTableLinkQR()">⬇ Download PNG</button><button class="btn" onclick="copyText(document.getElementById(\'tlInput\').value)">📋 Copy Text</button><button class="btn" onclick="tableLinkPreset();toast(\'Menu link lag gaya\')">↺ Menu Link</button></div>'+
  '<p class="tiny mut mono" id="tlText" style="word-break:break-all;margin-top:10px"></p></div>'+
  '<div style="text-align:center"><span class="qrbox" id="tlBox"><canvas id="tlCanvas" width="200" height="200"></canvas></span><p class="tiny mut" style="margin-top:8px" id="tlTableName"></p></div></div></div>'+
  '<div class="glass panel"><h3>🎨 QR Designer</h3><div class="rowflex"><div><label>Brand name on cards</label><input id="dBrand" value="'+esc(state.biz.name)+'"></div><div><label>QR size (px)</label><select id="dSize"><option>200</option><option selected>300</option><option>512</option></select></div><div><label>Frame colour</label><select id="dColor"><option value="#F12B3D">CafeOS Red</option><option value="#111111">Black</option><option value="#9B6245">Coffee</option></select></div></div><p class="tiny mut" style="margin-top:8px">Designer settings apply to downloads and printed table cards from this center.</p></div>'+
  '<div class="glass panel"><h3>✨ Custom QR Generator — Any Link / Text / UPI</h3><p class="small mut">Koi bhi link, text, number ya UPI ID daalo — type karte hi live QR banta hai, bina button dabaye. Offline engine, turant ready.</p><div class="rowflex"><div style="flex:3"><label>Text / Link / UPI ID</label><input id="customQrText" value="'+menuUrl('')+'" oninput="drawCustomQR()"></div><button class="btn red" onclick="drawCustomQR();toast(\'Custom QR ready!\')">Generate QR</button></div><div style="text-align:center;margin:16px 0"><span class="qrbox"><canvas id="qrCustom" width="220" height="220"></canvas></span></div><div class="rowflex"><button class="btn red" onclick="qrPNG(document.getElementById(\'customQrText\').value,function(u){download(u,\'custom-qr.png\')})">⬇ Download PNG</button><button class="btn" onclick="svgQR(document.getElementById(\'customQrText\').value,\'custom-qr\')">⬇ SVG</button><button class="btn" onclick="copyText(document.getElementById(\'customQrText\').value)">📋 Copy Text</button><a class="btn" id="waCustom" target="_blank" rel="noopener" href="#">💬 Send on WhatsApp</a><button class="btn" onclick="copyText(menuUrl(\'\'))">📋 Copy Menu URL</button><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text='+encodeURIComponent('☕ '+state.biz.name+' — Digital Menu: '+menuUrl(''))+'">💬 WhatsApp Menu Link</a></div></div>';
},

/* ---- Products ---- */
products: function(){
  return head('Products & Categories','Your menu catalog. Variants and recipes power POS pricing and stock deduction.')+
  '<div class="glass panel"><div class="tblwrap"><table><tr><th>Photo</th><th>Item</th><th>Category</th><th>Type</th><th>Base price</th><th>Variants</th><th>Recipe cost</th><th>Gross contribution</th></tr>'+
  state.products.map(function(p){ var c=prodCost(p); var im=prodImg(p); return '<tr><td>'+(im?'<img class="pthumb" src="'+im+'" alt="'+esc(p.name)+'">':'<span class="pthumb-none">'+p.emoji+'</span>')+'<br><button class="btn sm red" style="margin-top:5px" onclick="editProduct(\''+p.id+'\')">✏️ Edit</button></td><td>'+p.emoji+' <b>'+esc(p.name)+'</b></td><td>'+esc(p.cat)+'</td><td>'+(p.veg?'🟢 Veg':'🔴 Non-veg')+'</td><td>'+fmt(P(p.base))+'</td><td class="small mut">'+Object.keys(p.variants).map(function(v){return v+(p.variants[v]?(' +'+fmt(P(p.variants[v]))):'');}).join(', ')+'</td><td>'+fmt(P(c))+'</td><td>'+fmt(P(p.base)-P(c))+' ('+Math.round((1-c/p.base)*100)+'%)</td></tr>'; }).join('')+'</table></div>'+
  '<p class="tiny mut">Gross contribution = selling price − direct ingredient cost. It is not net profit. Edit dabao — naam, price, category aur photo sab badal sakte ho.</p></div>'+
  '<div class="glass panel"><h3>➕ Add New Product</h3><div class="rowflex"><div><label>Name</label><input id="npName" placeholder="Filter Coffee"></div><div><label>Category</label><select id="npCat">'+state.categories.map(function(c){return '<option>'+c+'</option>';}).join('')+'</select></div><div><label>Base price (₹)</label><input id="npPrice" type="number" value="100"></div><div><label>Type</label><select id="npVeg"><option value="1">Veg</option><option value="0">Non-veg</option></select></div></div>'+
  '<div class="rowflex" style="margin-top:10px"><button class="btn" onclick="pickNpPhoto()">📷 Photo Lagao (optional)</button><span id="npPhotoInfo" class="small mut">Koi photo nahi chuna</span><button class="btn" id="npPhotoRemove" style="display:none" onclick="clearNpPhoto()">🗑 Photo Hatado</button></div>'+
  '<div style="margin-top:12px"><button class="btn red" onclick="addProduct()">➕ Add Product</button></div></div>'+
  '<div class="glass panel"><h3>🏷 Categories</h3><div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">'+state.categories.map(function(c){ return '<button class="chip" onclick="renameCategory(\''+esc(c)+'\')" title="Rename category">✏️ '+esc(c)+'</button>'; }).join('')+'</div><div class="rowflex"><div><label>New category name</label><input id="ncatName" placeholder="e.g. Beverages"></div><button class="btn red" onclick="addCategory()">➕ Add Category</button></div></div>';
},
/* ---- Inventory ---- */
inventory: function(){
  return head('Inventory','Live stock. Completed orders deduct recipe ingredients exactly once; every movement is logged.')+
  '<div class="glass panel"><div class="tblwrap"><table><tr><th>Ingredient</th><th>Stock</th><th>Reorder level</th><th>Cost / unit</th><th>Status</th><th>Adjust</th></tr>'+
  state.ingredients.map(function(i,ix){ var low=i.qty<=i.reorder; return '<tr><td><b>'+esc(i.name)+'</b></td><td>'+i.qty+' '+esc(i.unit)+'</td><td>'+i.reorder+' '+esc(i.unit)+'</td><td>'+fmt(P(i.costPer))+'</td><td><span class="tag '+(low?'red':'green')+'">'+(low?'LOW STOCK':'In stock')+'</span></td><td style="white-space:nowrap"><button class="btn sm" onclick="adjStock('+ix+',100)">+100</button> <button class="btn sm" onclick="adjStock('+ix+',-50)">−50</button> <button class="btn sm red" onclick="editIngredient('+ix+')">✏️ Edit</button></td></tr>'; }).join('')+'</table></div></div>'+
  '<div class="glass panel"><h3>Stock movements</h3>'+(state.movements.length? '<div class="tblwrap"><table><tr><th>Item</th><th>Change</th><th>Reason</th><th>When</th></tr>'+state.movements.slice(0,12).map(function(m){return '<tr><td>'+esc(m.item)+'</td><td>'+(m.change>0?'+':'')+m.change+' '+esc(m.unit)+'</td><td>'+esc(m.reason)+'</td><td>'+esc(m.when)+'</td></tr>';}).join('')+'</table></div>' : '<div class="empty">No movements yet. Complete a POS order to see recipe deduction here.</div>')+'</div>';
},
/* ---- Recipes ---- */
recipes: function(){
  return head('Recipe Costing','Ingredients per item, direct cost and gross contribution at the Regular price.')+
  '<div class="grid g2">'+state.products.map(function(p){ var c=prodCost(p);
    return '<div class="glass panel" style="margin:0"><h3>'+p.emoji+' '+esc(p.name)+' — '+fmt(P(p.base))+'</h3>'+
    Object.keys(p.recipe).map(function(k){ var i=ing(k); return '<div class="tot"><span>'+esc(k)+' × '+p.recipe[k]+' '+(i?esc(i.unit):'')+'</span><span>'+(i?fmt(P(p.recipe[k]*i.costPer)):'—')+'</span></div>'; }).join('')+
    '<div class="tot grand"><span>Direct cost '+fmt(P(c))+' · Contribution</span><span>'+fmt(P(p.base)-P(c))+'</span></div></div>'; }).join('')+'</div>'+
  '<p class="tiny mut" style="margin-top:10px">Gross contribution excludes rent, staff and overheads — it is not net profit.</p>';
},
/* ---- Suppliers / Purchases ---- */
suppliers: function(){
  return head('Suppliers','Supplier profiles and outstanding balances.')+
  '<div class="glass panel"><div class="tblwrap"><table><tr><th>Supplier</th><th>Phone</th><th>Balance payable</th><th>Edit</th></tr>'+state.suppliers.map(function(s,ix){return '<tr><td><b>'+esc(s.name)+'</b></td><td>'+esc(s.phone)+'</td><td>'+fmt(s.balance)+'</td><td><button class="btn sm red" onclick="editSupplier('+ix+')">✏️ Edit</button></td></tr>';}).join('')+'</table></div>'+
  '<div class="rowflex" style="margin-top:12px"><div><label>Supplier name</label><input id="nsName"></div><div><label>Phone</label><input id="nsPhone"></div><button class="btn red" onclick="addSupplier()">Add Supplier</button></div></div>';
},
purchases: function(){
  return head('Purchases','Receiving stock through a purchase adds it to inventory and logs the movement.')+
  '<div class="glass panel"><div class="rowflex"><div><label>Ingredient</label><select id="puIng">'+state.ingredients.map(function(i){return '<option>'+esc(i.name)+'</option>';}).join('')+'</select></div><div><label>Quantity</label><input id="puQty" type="number" value="500"></div><div><label>Supplier</label><select id="puSup">'+state.suppliers.map(function(s){return '<option>'+esc(s.name)+'</option>';}).join('')+'</select></div><button class="btn red" onclick="addPurchase()">Receive Stock</button></div></div>'+
  '<div class="glass panel"><h3>Purchase history</h3>'+(state.purchases.length? '<div class="tblwrap"><table><tr><th>Ingredient</th><th>Qty</th><th>Supplier</th><th>Cost</th></tr>'+state.purchases.map(function(p){return '<tr><td>'+esc(p.ing)+'</td><td>'+p.qty+'</td><td>'+esc(p.sup)+'</td><td>'+fmt(p.cost)+'</td></tr>';}).join('')+'</table></div>' : '<div class="empty">No purchases recorded yet.</div>')+'</div>';
},
/* ---- Customers / Loyalty ---- */
customers: function(){
  return head('Customers','Profiles built from completed orders: visits, spend and loyalty points.')+
  '<div class="glass panel"><div class="tblwrap"><table><tr><th>Customer</th><th>Phone</th><th>Visits</th><th>Total spent</th><th>Loyalty points</th><th>Edit</th></tr>'+state.customers.map(function(c,ix){return '<tr><td><b>'+esc(c.name)+'</b></td><td>'+esc(c.phone||'—')+'</td><td>'+c.visits+'</td><td>'+fmt(c.spent)+'</td><td>⭐ '+c.points+'</td><td><button class="btn sm red" onclick="editCustomer('+ix+')">✏️ Edit</button></td></tr>';}).join('')+'</table></div>'+
  '<div class="rowflex" style="margin-top:12px"><div><label>Name</label><input id="ncName"></div><div><label>Phone</label><input id="ncPhone"></div><button class="btn red" onclick="addCustomer()">Add Customer</button></div>'+
  '<p class="tiny mut" style="margin-top:8px">Marketing messages are only sent with customer consent.</p></div>';
},
loyalty: function(){
  return head('Loyalty Program','Earn 10 points per ₹100 spent on completed orders. Points appear on customer profiles automatically.')+
  '<div class="grid g3"><div class="glass panel" style="margin:0"><h3>🥉 Bronze</h3><p class="small mut">0–199 points · Welcome offers</p></div><div class="glass panel" style="margin:0"><h3>🥈 Silver</h3><p class="small mut">200–499 points · Free add-on Fridays</p></div><div class="glass panel" style="margin:0"><h3>🥇 Gold</h3><p class="small mut">500+ points · Birthday treat + priority</p></div></div>'+
  '<div class="glass panel" style="margin-top:14px"><h3>Top members</h3>'+(state.customers.filter(function(c){return c.points>0;}).length? state.customers.filter(function(c){return c.points>0;}).map(function(c){return '<div class="tot"><span>'+esc(c.name)+'</span><span>⭐ '+c.points+'</span></div>';}).join('') : '<div class="empty">No points earned yet — complete an order to award points.</div>')+'</div>';
},
/* ---- Staff ---- */
staff: function(){
  return head('Staff Management','Roles: Owner (full), Manager, Cashier (POS), Waiter (tables/orders), Kitchen (KDS only).')+
  '<div class="glass panel"><div class="tblwrap"><table><tr><th>Name</th><th>Role</th><th>Access</th><th>Edit</th></tr>'+state.staff.map(function(s,ix){return '<tr><td><b>'+esc(s.name)+'</b></td><td>'+esc(s.role)+'</td><td class="small mut">'+({Owner:'Everything',Manager:'Operations',Cashier:'POS & payments',Waiter:'Tables & orders',Kitchen:'Kitchen display'})[s.role]+'</td><td><button class="btn sm red" onclick="editStaff('+ix+')">✏️ Edit</button></td></tr>';}).join('')+'</table></div>'+
  '<div class="rowflex" style="margin-top:12px"><div><label>Name</label><input id="nstName"></div><div><label>Role</label><select id="nstRole"><option>Manager</option><option>Cashier</option><option>Waiter</option><option>Kitchen</option></select></div><button class="btn red" onclick="addStaff()">Add Staff</button></div></div>';
},
/* ---- Expenses ---- */
expenses: function(){
  var tot = state.expenses.reduce(function(s,e){return s+P(e.amount);},0);
  return head('Expenses','Day-to-day cafe expenses. Total this session: '+fmt(tot))+
  '<div class="glass panel"><div class="rowflex"><div><label>Label</label><input id="exLabel" placeholder="Gas refill"></div><div><label>Amount (₹)</label><input id="exAmt" type="number" value="200"></div><button class="btn red" onclick="addExpense()">Add Expense</button></div>'+
  '<div class="tblwrap" style="margin-top:12px"><table><tr><th>Label</th><th>Amount</th><th>When</th><th>Edit</th></tr>'+state.expenses.map(function(e,ix){return '<tr><td>'+esc(e.label)+'</td><td>'+fmt(P(e.amount))+'</td><td>'+esc(e.date)+'</td><td><button class="btn sm red" onclick="editExpense('+ix+')">✏️ Edit</button></td></tr>';}).join('')+'</table></div></div>';
},
/* ---- Analytics ---- */
analytics: function(){
  var byProd={}; state.orders.filter(function(o){return o.status!=='Cancelled';}).forEach(function(o){ o.items.forEach(function(it){ byProd[it.name]=(byProd[it.name]||0)+it.price*it.qty; }); });
  var mx=Math.max.apply(null,Object.values(byProd).concat([1]));
  var rows=Object.keys(byProd).sort(function(a,b){return byProd[b]-byProd[a];}).map(function(k){ return '<div class="bar-row"><span style="width:140px">'+esc(k)+'</span><div class="bar-track"><div class="bar-fill" style="width:'+Math.round(byProd[k]/mx*100)+'%"></div></div><b>'+fmt(byProd[k])+'</b></div>'; }).join('') || '<p class="mut small">No sales data yet.</p>';
  var methods={}; state.payments.forEach(function(p){ methods[p.method]=(methods[p.method]||0)+p.amount; });
  var mrows=Object.keys(methods).map(function(k){return '<div class="tot"><span>'+k+'</span><span>'+fmt(methods[k])+'</span></div>';}).join('') || '<p class="mut small">No payments recorded yet.</p>';
  var taxTot=state.orders.filter(function(o){return o.status!=='Cancelled';}).reduce(function(s,o){return s+o.tax;},0);
  var expTot=state.expenses.reduce(function(s,e){return s+P(e.amount);},0);
  return head('Analytics & Reports','Built only from your real orders, payments and expenses in this session.')+
  '<div class="kpis"><div class="glass kpi"><div class="l">REVENUE</div><div class="v count-num" data-count="'+(todaySales()/100)+'" data-money="1">₹0</div></div><div class="glass kpi"><div class="l">TAX COLLECTED</div><div class="v count-num" data-count="'+(taxTot/100)+'" data-money="1">₹0</div></div><div class="glass kpi"><div class="l">EXPENSES</div><div class="v count-num" data-count="'+(expTot/100)+'" data-money="1">₹0</div></div><div class="glass kpi"><div class="l">REVENUE − EXPENSES</div><div class="v count-num" data-count="'+((todaySales()-expTot)/100)+'" data-money="1">₹0</div></div></div>'+
  '<div class="grid g2"><div class="glass panel"><h3>Product-wise sales</h3>'+rows+'</div><div class="glass panel"><h3>Payment-method breakdown</h3>'+mrows+'<button class="btn" style="margin-top:12px" onclick="exportCSV()">⬇ Export Sales CSV</button></div></div>'+
  '<p class="tiny mut">“Revenue − expenses” is a simple session estimate, not audited net profit.</p>';
},
/* ---- AI Assistant ---- */
ai: function(){
  return head('AI Cafe Assistant','Answers are computed from your live workspace data — never invented.')+
  '<div class="glass panel"><div id="aiLog" style="display:grid;gap:10px;margin-bottom:14px"><div class="glass" style="padding:12px 14px">👋 Ask me: “How much did I sell today?”, “Which product sold the most?”, “What is running low?”, “How many orders are pending?”</div></div>'+
  '<div class="rowflex"><div style="flex:3"><label>Your question</label><input id="aiQ" placeholder="How much did I sell today?" onkeydown="if(event.key===\'Enter\')askAI()"></div><button class="btn red" onclick="askAI()">Ask</button></div></div>';
},
/* ---- Branches ---- */
branches: function(){
  return head('Branch Management','Branch-wise view of your outlets. Records stay inside your one business workspace.')+
  '<div class="grid g2">'+state.branches.map(function(b){ return '<div class="glass panel" style="margin:0"><h3>🏬 '+esc(b.name)+'</h3><p class="small mut">Sales are tracked centrally in this static edition; the main outlet holds all live orders.</p><div class="tot"><span>Orders today</span><span>'+state.orders.length+'</span></div><div class="tot"><span>Sales</span><span>'+fmt(todaySales())+'</span></div></div>'; }).join('')+'</div>';
},
/* ---- Payments ---- */
payments: function(){
  if(!state.payments.length) return head('Payment Management','Every recorded payment with method, status and reference.')+'<div class="empty">No payments recorded yet. Place a POS order to record one.</div><div class="glass panel"><h3>💳 Payment methods</h3><p class="small">Cash, UPI, Card aur split payments POS se record hote hain. UPI “Pending verification” rehta hai jab tak bank app me confirm na karo. <b>Pay with Razorpay (Test)</b> bhi POS me hai — test payment, koi real money nahi. <b>Pay with PhonePe (UPI)</b> se customer PhonePe app me cafe ke UPI ID par pay karta hai — amount pehle se bhara hota hai; payment bhi “Pending verification” rehti hai jab tak PhonePe app me confirm karke yahan Mark Verified na karo.</p><p class="tiny mut">PhonePe ka full Payment Gateway (online PG, merchant dashboard) is static site me nahi hai — uske liye PhonePe merchant account + backend server chahiye hota hai, jahan merchantId/saltKey (secret) server par rehta hai. Secret kabhi web page me nahi dala jata.</p></div>';
  return head('Payment Management','UPI stays “Pending verification” until you confirm it in your bank app and mark it verified here.')+
  '<div class="glass panel"><div class="tblwrap"><table><tr><th>Order</th><th>Method</th><th>Amount</th><th>Status</th><th>Reference</th><th></th></tr>'+
  state.payments.map(function(p,ix){ return '<tr><td class="mono">'+p.order+'</td><td>'+p.method+'</td><td>'+fmt(p.amount)+'</td><td><span class="tag '+(p.status==='Verified'?'green':'amber')+'">'+p.status+'</span></td><td class="tiny mut">'+esc(p.ref||'—')+'</td><td>'+(p.status!=='Verified'?'<button class="btn sm red" onclick="verifyPayment('+ix+')">Mark Verified ✓</button>':'')+'</td></tr>'; }).join('')+'</table></div></div>';
},
/* ---- Subscription ---- */
subscription: function(){
  return head('Subscription','7-day free trial · Monthly plans. A plan activates only after a verified payment — never on a button click alone.')+
  '<div class="glass panel"><div class="tot"><span>Current plan</span><b>'+state.plan.name+' — '+fmt(P(state.plan.price))+'/month</b></div><div class="tot"><span>Trial</span><span>Day '+state.plan.trialDay+' of 7</span></div><div class="tot"><span>Status</span><span class="tag green">Trial active</span></div></div>'+
  '<div class="grid g3">'+[['Starter',299,'1 outlet · 2 staff · POS · QR menu · basic reports'],['Growth',699,'1 outlet · 8 staff · KDS · recipe costing · loyalty · advanced analytics'],['Enterprise',1499,'3 outlets · 25 staff · multi-branch · priority support']].map(function(pl){ return '<div class="glass price" style="padding:20px"><h3>'+pl[0].toUpperCase()+'</h3><div class="amt" style="font-size:30px">₹'+pl[1].toLocaleString('en-IN')+'<span class="small mut">/mo</span></div><p class="small mut">'+pl[2]+'</p><button class="btn '+(state.plan.name===pl[0]?'':'red')+'" style="width:100%" onclick="requestPlan(\''+pl[0]+'\','+pl[1]+')">'+(state.plan.name===pl[0]?'Current plan':'Request '+pl[0])+'</button></div>'; }).join('')+'</div>'+
  '<div class="glass panel" style="margin-top:14px"><h3>Payment &amp; request history</h3>'+(state.subRequests.length? state.subRequests.map(function(r){return '<div class="tot"><span>'+esc(r.plan)+' — '+esc(r.when)+'</span><span class="tag amber">'+esc(r.status)+'</span></div>';}).join('') : '<p class="mut small">No requests yet.</p>')+
  '<p class="tiny mut" style="margin-top:8px">💳 Razorpay (Test) POS me available hai — test payment se order Paid hota hai (unverified). Live payments ke liye live Key ID + secret server par chahiye hota hai; secret kabhi web page me nahi dala jata.</p></div>';
},
/* ---- Settings ---- */
settings: function(){
  var b=state.biz;
  var th = (typeof cafeTheme!=='undefined'?cafeTheme:'classic');
  var md = (typeof cafeMode!=='undefined'?cafeMode:'night');
  var THEME_IMG={classic:'assets/theme-classic.jpg',cinema:'assets/theme-movie.jpg',aqua:'assets/theme-water.jpg',latte:'assets/theme-latte.jpg',emerald:'assets/theme-emerald.jpg'};
  function sw(name, label){ return '<button class="theme-swatch'+(th===name?' on':'')+'" data-theme="'+name+'" onclick="setTheme(\''+name+'\')"><img src="'+THEME_IMG[name]+'" alt="'+label+' theme preview"><span>'+label+'</span></button>'; }
  return head('Settings','Cafe Owner Details, look & feel, Google account aur payments — sab kuch yahin se.')+
  '<div class="glass panel"><h3>🏪 Cafe Owner Details</h3><p class="small mut">Ye details sidebar, bills/invoices aur QR codes par dikhti hain. Save karte hi turant lag jati hain aur is browser me save rehti hain.</p><div class="grid g2">'+
  '<div><label>Owner name</label><input id="sOwner" value="'+esc(b.owner||'')+'"></div>'+
  '<div><label>Owner phone</label><input id="sOwnerPhone" value="'+esc(b.ownerPhone||b.phone)+'"></div>'+
  '<div><label>Cafe name</label><input id="sName" value="'+esc(b.name)+'"></div>'+
  '<div><label>Cafe phone</label><input id="sPhone" value="'+esc(b.phone)+'"></div>'+
  '<div><label>Email</label><input id="sEmail" type="email" placeholder="cafe@example.com" value="'+esc(b.email||'')+'"></div>'+
  '<div><label>Address</label><input id="sAddr" value="'+esc(b.address)+'"></div>'+
  '<div><label>GSTIN (optional)</label><input id="sGst" value="'+esc(b.gstin)+'"></div>'+
  '<div><label>UPI ID (VPA)</label><input id="sUpi" value="'+esc(b.upi)+'"></div>'+
  '<div><label>UPI payee name</label><input id="sUpiName" value="'+esc(b.upiName)+'"></div>'+
  '<div><label>Tax %</label><input id="sTax" type="number" value="'+b.taxPct+'"></div>'+
  '<div><label>Service charge %</label><input id="sSvc" type="number" value="'+b.servicePct+'"></div></div>'+
  '<button class="btn red" style="margin-top:14px" onclick="saveSettings()">💾 Save Owner Details</button>'+
  '<p class="tiny mut" style="margin-top:10px">Owner: <b>'+esc(b.owner||'—')+'</b> · Cafe: <b>'+esc(b.name)+'</b> · UPI: <span class="mono">'+esc(b.upi)+'</span></p></div>'+
  '<div class="glass panel"><h3>🎨 Look &amp; Feel — Day / Night + Theme</h3>'+
  '<label>Day / Night mode</label><div class="mode-row"><button class="btn'+(md==='day'?' on':'')+'" onclick="setMode(\'day\')">☀️ Day (Light)</button><button class="btn'+(md==='night'?' on':'')+'" onclick="setMode(\'night\')">🌙 Night (Dark)</button></div>'+
  '<label style="margin-top:14px">Theme — 5 premium themes</label><div class="theme-swatches">'+
  sw('classic','☕ Classic')+sw('cinema','🎬 Movie')+sw('aqua','🌊 Water')+sw('latte','🥛 Latte')+sw('emerald','💚 Emerald')+
  '</div><p class="small mut">Classic: deep black + glowing red · Movie: cinematic amber/gold · Water: deep blue-teal · Latte: warm cream/brown · Emerald: fresh green. Theme aur Day/Night dono is browser me save rehte hain.</p></div>'+
  '<div class="glass panel" id="googleSettingsCard"><h3>👤 Google Account</h3><p class="small mut">Google se sign in karo — tumhara naam aur email yahan dikhega.</p><button class="btn red" onclick="googleLogin()">Sign in with Google</button></div>'+
  '<div class="glass panel"><h3>💳 Payment Gateway — Razorpay (Test) + PhonePe (UPI)</h3><p class="small">POS me <b>Pay with Razorpay (Test)</b> se test payment le sakte ho — koi real money nahi kat-ta. <b>Pay with PhonePe (UPI)</b> se customer ke phone par PhonePe app khul jati hai, amount pehle se bhara hota hai, aur wo cafe ke UPI ID par pay karta hai — iske liye Settings me UPI ID set hona chahiye. UPI/Cash/Card aur split payments waise hi chalte hain, UPI “Pending verification” rehta hai jab tak bank app me confirm na karo.</p><p class="tiny mut">Test Key ID public hai; koi secret key is page me nahi hai — secret sirf server par rakha jata hai. PhonePe ka full Payment Gateway (merchant dashboard, online PG) is static site me nahi hai — uske liye PhonePe merchant account + backend server chahiye, jahan merchantId/saltKey server par rehte hain.</p></div>';
},
};


/* ================= ACTIONS ================= */
var lastVariant='Regular';
function addToCart(pid){
  var p=state.products.find(function(x){return x.id===pid;}); if(!p) return;
  var vs=Object.keys(p.variants); var v=vs.indexOf(lastVariant)>=0?lastVariant:vs[0];
  var ex=cart.find(function(l){return l.pid===pid&&l.variant===v;});
  if(ex) ex.qty++;
  else cart.push({pid:pid,name:p.name,variant:v,price:P(p.base+(p.variants[v]||0)),qty:1,cat:p.cat});
  toast(p.name+' ('+v+') added'); showModule('pos');
  var sel=document.getElementById('varSel'); if(sel){ sel.onchange=function(){ lastVariant=sel.value; }; }
}
function chQty(i,d){ cart[i].qty+=d; if(cart[i].qty<=0) cart.splice(i,1); showModule('pos'); }
function placeOrder(){
  if(!onceGuard('placeOrder', 3000)) return;
  if(!cart.length){ toast('Cart is empty — add a product first.'); return; }
  var disc=parseFloat(document.getElementById('discInp').value)||0;
  var o=createOrder({items:cart.slice(), discountPct:disc, type:document.getElementById('ordType').value, table:document.getElementById('ordTable').value, source:'POS'});
  var t=o.total, paid=0;
  function rec(method, amtStr){
    var amt = amtStr===''? (t-paid) : P(parseFloat(amtStr)||0);
    if(amt<=0) return;
    var pay={order:o.num, method:method, amount:Math.min(amt, t-paid), status:(method==='UPI'?'Pending verification':'Verified'), ref:(method==='UPI'?o.num:''), when:new Date()};
    o.payments.push(pay); state.payments.unshift(pay); paid+=pay.amount;
  }
  rec(document.getElementById('payM1').value, document.getElementById('payA1').value);
  var m2=document.getElementById('payM2').value;
  if(m2 && paid<t) rec(m2, document.getElementById('payA2').value);
  refreshPayStatus(o);
  cart=[];
  logAudit('Order '+o.num+' placed — '+fmt(o.total));
  toast('Order '+o.num+' placed — sent to Kitchen. '+fmt(o.total)+(paid?(' · recorded '+fmt(paid)):' · unpaid'));
  showModule('orders');
  openInvoice(o.id);
}
var menuCart=[];
function setMenuTable(t){ var s=document.getElementById('menuTable'); if(s) s.value=t; }
function menuAdd(pid){
  var p=state.products.find(function(x){return x.id===pid;});
  var ex=menuCart.find(function(l){return l.pid===pid;});
  if(ex) ex.qty++; else menuCart.push({pid:pid,name:p.name,variant:'Regular',price:P(p.base),qty:1,cat:p.cat});
  renderMenuCart(); toast(p.name+' added to your order');
}
function renderMenuCart(){
  var el=document.getElementById('menuCart'); if(!el) return;
  var t=calcTotals(menuCart,0);
  el.innerHTML = menuCart.length? menuCart.map(function(l){return '<div class="cartline"><span>'+esc(l.name)+' × '+l.qty+'</span><b>'+fmt(l.price*l.qty)+'</b></div>';}).join('')+'<div class="tot grand"><span>Total (incl. '+state.biz.taxPct+'% tax)</span><span>'+fmt(t.total)+'</span></div>' : '<p class="mut small">Your cart is empty.</p>';
}
function afterMenu(){ renderMenuCart(); }
function menuPlace(){
  if(!menuCart.length){ toast('Your cart is empty.'); return; }
  var tbl=document.getElementById('menuTable').value;
  var o=createOrder({items:menuCart.slice(), type:tbl?'Dine-in':'Takeaway', table:tbl, customer:document.getElementById('menuCust').value||'Walk-in Guest', source:'QR Menu'});
  menuCart=[]; renderMenuCart();
  toast('Order '+o.num+' placed! It is now with the kitchen.'); showModule('kitchen');
}
function setQrAmt(v){ var i=document.getElementById('qrAmt'); if(i){ i.value=v; } document.querySelectorAll('.amtchips button').forEach(function(b){ b.classList.toggle('on', String(b.getAttribute('data-amt'))===String(v)); }); afterQR(); }
function afterQR(){
  var amt=P(parseFloat((document.getElementById('qrAmt')||{}).value)||0);
  var ref=(document.getElementById('qrRef')||{}).value||'';
  var s=upiString(amt, ref);
  var hero=document.getElementById('qrBillHero'); if(hero) drawQR(hero,s,260);
  var c1=document.getElementById('qrBill'); if(c1) drawQR(c1,s,200);
  var txt=document.getElementById('qrBillTxt'); if(txt) txt.textContent=s;
  var txt2=document.getElementById('qrBillTxt2'); if(txt2) txt2.textContent=s;
  var amtEl=document.getElementById('qrAmtShow'); if(amtEl) amtEl.textContent=fmt(amt);
  var refEl=document.getElementById('qrRefShow'); if(refEl) refEl.textContent=ref||'—';
  var c2=document.getElementById('qrMenu'); if(c2) drawQR(c2,menuUrl(''),200);
  document.querySelectorAll('.tqr').forEach(function(c){ drawQR(c, menuUrl(c.getAttribute('data-t')), 110); });
}
function dlQR(canvasId, text, name){ qrPNG(text,function(u){ download(u,name+'.png'); }); }
function svgQR(text, name){ qrSVG(text,function(s){ downloadText(s,name+'.svg','image/svg+xml'); }); }
function dlTableQR(t){ qrPNG(menuUrl(t),function(u){ download(u,'table-'+t+'-qr.png'); }); }
function bulkTableQR(){
  var i=0; function next(){ if(i>=state.tables.length){ toast('All table QRs downloaded.'); return; } dlTableQR(state.tables[i].n); i++; setTimeout(next,450); } next();
}
function adjStock(ix, d){
  var i=state.ingredients[ix]; i.qty=Math.max(0,i.qty+d);
  state.movements.unshift({item:i.name, change:d, unit:i.unit, reason:'Manual adjustment', when:'Just now'});
  showModule('inventory');
}
function addTable(){
  var n=document.getElementById('ntName').value.trim(); if(!n){ toast('Enter a table name.'); return; }
  state.tables.push({n:n, seats:parseInt(document.getElementById('ntSeats').value)||4}); toast('Table '+n+' added with its own QR.'); showModule('tables');
}
var npPhoto='';
function pickNpPhoto(){ photoTarget='np'; document.getElementById('photoFile').click(); }
function clearNpPhoto(){ npPhoto=''; var i=document.getElementById('npPhotoInfo'); if(i) i.textContent='Koi photo nahi chuna'; var r=document.getElementById('npPhotoRemove'); if(r) r.style.display='none'; toast('Photo hata diya.'); }
function addProduct(){
  var n=document.getElementById('npName').value.trim(); if(!n){ toast('Enter a product name.'); return; }
  var np={id:'p'+Date.now(), name:n, cat:document.getElementById('npCat').value, emoji:'🍽', veg:document.getElementById('npVeg').value==='1', base:parseFloat(document.getElementById('npPrice').value)||0, variants:{Regular:0}, recipe:{}};
  if(npPhoto) np.img=npPhoto;
  state.products.push(np);
  npPhoto='';
  toast(n+' added to the menu'+(np.img?' with photo 📷':'')+'.'); showModule('products');
}
function addCategory(){
  var n=document.getElementById('ncatName').value.trim(); if(!n){ toast('Category name likho.'); return; }
  if(state.categories.indexOf(n)>=0){ toast('Ye category pehle se hai.'); return; }
  state.categories.push(n); logAudit('Category added: '+n); toast('Category "'+n+'" add ho gayi ✓'); showModule('products');
}
function addSupplier(){ var n=document.getElementById('nsName').value.trim(); if(!n) return; state.suppliers.push({name:n, phone:document.getElementById('nsPhone').value, balance:0}); showModule('suppliers'); }
function addPurchase(){
  var name=document.getElementById('puIng').value, qty=parseFloat(document.getElementById('puQty').value)||0, sup=document.getElementById('puSup').value;
  var i=ing(name); if(!i||qty<=0) return;
  i.qty+=qty; var cost=P(qty*i.costPer);
  state.purchases.unshift({ing:name, qty:qty, sup:sup, cost:cost});
  state.movements.unshift({item:name, change:qty, unit:i.unit, reason:'Purchase · '+sup, when:'Just now'});
  var s=state.suppliers.find(function(x){return x.name===sup;}); if(s) s.balance+=cost;
  toast('Received '+qty+' '+i.unit+' of '+name+'. Stock updated.'); showModule('purchases');
}
function addCustomer(){ var n=document.getElementById('ncName').value.trim(); if(!n) return; state.customers.push({name:n, phone:document.getElementById('ncPhone').value, points:0, visits:0, spent:0}); showModule('customers'); }
function addStaff(){ var n=document.getElementById('nstName').value.trim(); if(!n) return; state.staff.push({name:n, role:document.getElementById('nstRole').value}); showModule('staff'); }
function addExpense(){ var l=document.getElementById('exLabel').value.trim(); if(!l) return; state.expenses.unshift({label:l, amount:parseFloat(document.getElementById('exAmt').value)||0, date:'Today'}); showModule('expenses'); }
function verifyPayment(ix){
  var p=state.payments[ix]; p.status='Verified'; logAudit('Payment verified: '+fmt(p.amount)+' for '+p.order);
  var o=state.orders.find(function(x){return x.num===p.order;}); if(o) refreshPayStatus(o);
  toast('Payment of '+fmt(p.amount)+' marked verified for '+p.order+'.'); showModule('payments');
}
/* ================= THEME + DAY/NIGHT (persisted in localStorage) ================= */
var cafeMode='night', cafeTheme='classic';
try{ cafeMode=localStorage.getItem('cafeos-mode')||'night'; cafeTheme=localStorage.getItem('cafeos-theme')||'classic'; }catch(e){}
function applyTheme(){
  try{
    document.documentElement.setAttribute('data-mode', cafeMode);
    document.documentElement.setAttribute('data-theme', cafeTheme);
    localStorage.setItem('cafeos-mode', cafeMode);
    localStorage.setItem('cafeos-theme', cafeTheme);
  }catch(e){
    document.documentElement.setAttribute('data-mode', cafeMode);
    document.documentElement.setAttribute('data-theme', cafeTheme);
  }
  var label = cafeMode==='day' ? '☀️ Day' : '🌙 Night';
  var b1=document.getElementById('modeBtn'); if(b1) b1.textContent=label;
  var b2=document.getElementById('modeBtnSide'); if(b2) b2.textContent=label;
  var THEME_IMG={classic:'assets/theme-classic.jpg',cinema:'assets/theme-movie.jpg',aqua:'assets/theme-water.jpg',latte:'assets/theme-latte.jpg',emerald:'assets/theme-emerald.jpg'};
  var hb=document.getElementById('themeHeroBg'); if(hb && THEME_IMG[cafeTheme]) hb.src=THEME_IMG[cafeTheme];
}
function toggleMode(){ cafeMode = cafeMode==='day' ? 'night' : 'day'; applyTheme(); toast(cafeMode==='day'?'Day mode on ☀️':'Night mode on 🌙'); if(currentModule==='settings') showModule('settings'); }
function setMode(m){ cafeMode=m; applyTheme(); toast(m==='day'?'Day mode on ☀️':'Night mode on 🌙'); if(currentModule==='settings') showModule('settings'); }
function setTheme(t){ cafeTheme=t; applyTheme(); logAudit('Theme changed: '+t); toast('Theme lag gaya: '+t+' ✨'); if(currentModule==='settings') showModule('settings'); }
function updateBizUI(){
  var n=document.getElementById('bizNameSide'); if(n) n.textContent=state.biz.name;
  var o=document.getElementById('bizOwnerSide'); if(o) o.textContent = state.biz.owner ? ('👤 '+state.biz.owner) : '';
  var meta=document.getElementById('bizMetaSide'); if(meta) meta.textContent='Trial · Day '+state.plan.trialDay+' of 7 · '+state.plan.name+' plan';
}
function loadPersistedBiz(){
  try{
    var raw=localStorage.getItem('cafeos-biz'); if(!raw) return;
    var saved=JSON.parse(raw); if(!saved || typeof saved!=='object') return;
    for(var k in saved){ if(saved[k]!==undefined && saved[k]!==null) state.biz[k]=saved[k]; }
  }catch(e){}
}
/* ================= RAZORPAY (TEST) — public Key ID only, NO secret in this page ================= */
var RAZORPAY_TEST_KEY='rzp_test_UA5ZaTi7Kdzfwg';
/* If checkout.js did not load yet (slow net / async script), load it on demand once, then retry. */
function loadRazorpayScript(cb){
  if(window.Razorpay){ cb(true); return; }
  var s=document.createElement('script');
  s.src='https://checkout.razorpay.com/v1/checkout.js'; s.async=true;
  var done=false;
  function fin(ok){ if(done) return; done=true; cb(ok); }
  s.onload=function(){ fin(!!window.Razorpay); };
  s.onerror=function(){ fin(false); };
  document.head.appendChild(s);
  setTimeout(function(){ fin(!!window.Razorpay); }, 8000);
}
function payWithRazorpayTest(){
  if(!onceGuard('razorpay', 5000)) return;
  if(!cart.length){ toast('Cart is empty — add a product first.'); return; }
  if(!window.Razorpay){
    toast('Razorpay load ho raha hai — 2 second rukho, phir se dabao…');
    loadRazorpayScript(function(ok){
      if(ok){ toast('Razorpay ready — ab Pay button phir se dabao.'); }
      else { toast('Razorpay load nahi hua (internet / browser block) — Cash / UPI se order karo. Cart safe hai.'); }
    });
    return; /* cart is NOT cleared — order is created only after Razorpay is ready */
  }
  var disc=parseFloat((document.getElementById('discInp')||{}).value)||0;
  var o=createOrder({items:cart.slice(), discountPct:disc, type:(document.getElementById('ordType')||{}).value||'Dine-in', table:(document.getElementById('ordTable')||{}).value||'', source:'POS · Razorpay Test'});
  var total=o.total; cart=[];
  try{
    var rzp=new Razorpay({
      key:RAZORPAY_TEST_KEY, amount:total, currency:'INR', name:state.biz.name,
      description:'Order '+o.num+' (Test — no real money)',
      prefill:{ name:(googleUser&&googleUser.displayName)||state.biz.owner||'', email:(googleUser&&googleUser.email)||state.biz.email||'', contact:state.biz.phone||'' },
      theme:{ color:'#F12B3D' },
      modal:{ escape:true, ondismiss:function(){ toast('Razorpay band kar diya — order '+o.num+' Unpaid ke roop me Orders me hai.'); showModule('orders'); } },
      handler:function(resp){
        var pay={order:o.num, method:'Razorpay (Test)', amount:total, status:'Test — unverified', ref:(resp&&resp.razorpay_payment_id)||'', when:new Date()};
        o.payments.push(pay); state.payments.unshift(pay); refreshPayStatus(o);
        logAudit('Razorpay Test payment for '+o.num+' — '+fmt(total)+' (unverified, test mode)');
        toast('Test payment mil gaya ✅ '+fmt(total)+' · Order '+o.num+' — abhi unverified hai, Payments me Mark Verified karo.');
        showModule('orders'); openInvoice(o.id);
      }
    });
    rzp.on('payment.failed', function(){ toast('Razorpay test payment fail ho gaya — order '+o.num+' Unpaid hai, Cash/UPI se try karo.'); showModule('orders'); });
    rzp.open();
  }catch(err){
    /* Checkout could not open (blocked iframe / CSP / browser) — never leave a blank overlay: go back to Orders where the Unpaid order is visible. */
    toast('Razorpay popup khul nahi paya — order '+o.num+' Orders me Unpaid hai, Cash/UPI se pay karo.');
    showModule('orders');
  }
}
/* ================= PHONEPE (UPI) — no gateway, no secret, no merchantId =================
   PhonePe Payment Gateway (online PG) needs a merchantId + saltKey (secret) + a
   server that signs requests — a static site has no server, so a secret must
   NEVER go in this page or in Git. This button uses the safe client-side
   option instead: a UPI deep link to the cafe's own UPI ID (Settings >
   Owner Details). The phone opens PhonePe (or any UPI app) with the amount
   pre-filled; the customer pays there. A deep link / QR scan alone never
   marks a bill paid — the payment stays "Pending verification" until the
   owner confirms it in the PhonePe app and taps Mark Verified in Payments. */
function payWithPhonePe(){
  if(!onceGuard('phonepe', 5000)) return;
  if(!cart.length){ toast('Cart is empty — add a product first.'); return; }
  var upiId=(state.biz.upi||'').trim();
  if(!upiId){
    toast('Pehle Settings me UPI ID daalo — bina UPI ID ke PhonePe payment nahi ho payega.');
    showModule('settings');
    return;
  }
  var disc=parseFloat((document.getElementById('discInp')||{}).value)||0;
  var o=createOrder({items:cart.slice(), discountPct:disc, type:(document.getElementById('ordType')||{}).value||'Dine-in', table:(document.getElementById('ordTable')||{}).value||'', source:'POS · PhonePe (UPI)'});
  var total=o.total; cart=[];
  var pay={order:o.num, method:'PhonePe (UPI)', amount:total, status:'Pending verification', ref:o.num, when:new Date()};
  o.payments.push(pay); state.payments.unshift(pay); refreshPayStatus(o);
  logAudit('PhonePe (UPI) payment link opened for '+o.num+' — '+fmt(total)+' (pending verification)');
  var upiLink=upiString(total, o.num);
  var isPhone=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent||'') || ('ontouchstart' in window);
  showModule('orders'); openInvoice(o.id);
  if(isPhone){
    toast('PhonePe khul raha hai — '+fmt(total)+' pehle se bhara hoga. Pay karke wapas aao, phir Payments me Mark Verified karo.');
    setTimeout(function(){ window.location.href=upiLink; }, 900);
  } else {
    /* Desktop: no UPI app to open — show the invoice QR to scan, and copy the
       UPI link silently (copyText would overwrite this instruction toast). */
    if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(upiLink); }
    toast('Desktop par ho — invoice ka QR PhonePe se scan karo. UPI link copy ho gaya hai, phone par paste karke bhi khol sakte ho.');
  }
}
/* ================= UNIQUE FEATURES: Voice Order, Repeat, Bestseller, Kitchen Timer, WhatsApp Bill ================= */
/* Voice-order parser — pure function (no DOM), so it can be unit-tested.
   Understands: "2 cappuccino", "ek masala tea", "do cold coffee aur ek sandwich",
   "three latte", "large cappuccino". Returns [{pid, qty, variant}]. */
var VOICE_NUMBERS={'ek':1,'do':2,'teen':3,'tin':3,'chaar':4,'char':4,'paanch':5,'panch':5,'chhe':6,'che':6,'saat':7,'aath':8,'nau':9,'das':10,'one':1,'two':2,'three':3,'four':4,'five':5,'six':6,'seven':7,'eight':8,'nine':9,'ten':10,'a':1,'an':1};
var VOICE_ALIASES=[
 ['choco lava cake','Choco Lava Cake'],['lava cake','Choco Lava Cake'],['chocolate cake','Choco Lava Cake'],
 ['cold coffee','Cold Coffee'],['masala tea','Masala Tea'],['masala chai','Masala Tea'],
 ['chicken burger','Chicken Burger'],['veg sandwich','Veg Sandwich'],
 ['cappuccino','Cappuccino'],['cappu','Cappuccino'],['cafe latte','Cafe Latte'],['latte','Cafe Latte'],
 ['croissant','Croissant'],['burger','Chicken Burger'],['sandwich','Veg Sandwich'],
 ['cake','Choco Lava Cake'],['chai','Masala Tea'],['tea','Masala Tea']
];
function parseVoiceOrder(text){
  var out=[];
  if(!text) return out;
  var parts=String(text).toLowerCase().replace(/,/g,' and ').split(/\s+(?:and|aur)\s+|\s+aur\s+/);
  parts.forEach(function(part){
    var s=' '+part.replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim()+' ';
    if(!s.trim()) return;
    var qty=1, variant=null;
    var m=s.match(/ (\d+) /);
    if(m){ qty=parseInt(m[1],10); }
    else {
      var toks=s.trim().split(' ');
      for(var i=0;i<toks.length;i++){ if(VOICE_NUMBERS[toks[i]]){ qty=VOICE_NUMBERS[toks[i]]; break; } }
    }
    if(qty<1) qty=1; if(qty>20) qty=20;
    if(/ large | bada | big /.test(s)) variant='Large';
    else if(/ cheese /.test(s)) variant='Cheese';
    else if(/ butter /.test(s)) variant='Butter';
    var found=null;
    for(var a=0;a<VOICE_ALIASES.length;a++){ if(s.indexOf(' '+VOICE_ALIASES[a][0]+' ')>=0 || s.indexOf(VOICE_ALIASES[a][0]+' ')===1 || s.trim()===VOICE_ALIASES[a][0]){ found=VOICE_ALIASES[a][1]; break; } }
    if(!found) return;
    var p=state.products.find(function(x){return x.name===found;}); if(!p) return;
    var vs=Object.keys(p.variants||{});
    if(!variant || vs.indexOf(variant)<0) variant=vs[0]||'Regular';
    var ex=out.find(function(l){return l.pid===p.id&&l.variant===variant;});
    if(ex) ex.qty+=qty;
    else out.push({pid:p.id, qty:qty, variant:variant});
  });
  return out;
}
function addVoiceItems(items){
  if(!items.length) return 0;
  var added=0;
  items.forEach(function(it){
    var p=state.products.find(function(x){return x.id===it.pid;}); if(!p) return;
    var price=P(p.base+((p.variants||{})[it.variant]||0));
    var ex=cart.find(function(l){return l.pid===it.pid&&l.variant===it.variant;});
    if(ex) ex.qty+=it.qty; else cart.push({pid:it.pid,name:p.name,variant:it.variant,price:price,qty:it.qty,cat:p.cat});
    added+=it.qty;
  });
  return added;
}
var __voiceRec=null;
/* Mic Test — sirf mic permission check karta hai, voice recognition chalu nahi karta.
   Isse permission aur speech recognition alag ho jate hain: agar Mic Test pass ho jaye
   to Voice Order kaam karega; agar fail ho to wajah saaf dikh jati hai. */
function testMic(){
  var btn=document.getElementById('micTestBtn');
  if(!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)){
    toastLong('Ye browser mic nahi deta — Chrome me kholo (bestforcafe.vercel.app). WhatsApp ke andar wale browser me mic nahi chalta.', 8000);
    return;
  }
  if(btn){ btn.textContent='⏳ Mic check…'; }
  toastLong('Mic check kar raha hoon — prompt aaye to Allow dabao…', 5000);
  navigator.mediaDevices.getUserMedia({audio:true}).then(function(stream){
    try{ stream.getTracks().forEach(function(t){ t.stop(); }); }catch(e){}
    if(btn){ btn.textContent='🎙️ Mic Test'; }
    toastLong('Mic OK ✓ — ab Voice Order dabao aur bolo, jaise "do cappuccino".', 6000);
  }).catch(function(err){
    if(btn){ btn.textContent='🎙️ Mic Test'; }
    var e=(err&&err.name)||'';
    if(e==='NotFoundError'||e==='OverconstrainedError'){ toastLong('Phone me mic nahi mila — koi aur app mic use kar rahi ho to band karo, phir dobara try karo.', 8000); }
    else { toastLong('Mic Block hai — Chrome ⋮ → Settings → Site settings → Microphone → bestforcafe.vercel.app → Allow karo, phir Mic Test dobara dabao.', 8000); }
  });
}
function startVoiceOrder(){
  var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){ toastLong('Voice is browser me supported nahi hai — type karke add karo. (Chrome / Edge me try karo)', 6000); return; }
  if(__voiceRec){ try{ __voiceRec.stop(); }catch(e){} __voiceRec=null; return; }
  /* Pehle mic permission maango — bina iske Chrome me prompt hi nahi aata aur voice chupchaap fail ho jata hai.
     Ye message lamba dikhta hai taaki 1-second wale toast me dab na jaye. */
  function beginRec(){
    try{ startVoiceRec(SR); }catch(e){ __voiceRec=null; toast('Voice start nahi hua — type karke add karo.'); }
  }
  if(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia){
    toastLong('Mic Allow dabna hai — abhi prompt aayega, usme Allow dabao…', 6000);
    navigator.mediaDevices.getUserMedia({audio:true}).then(function(stream){
      try{ stream.getTracks().forEach(function(t){ t.stop(); }); }catch(e){}
      beginRec();
    }).catch(function(err){
      toastLong('Mic permission nahi mili — Chrome ⋮ → Settings → Site settings → Microphone → bestforcafe.vercel.app → Allow karo, phir dobara try karo.', 8000);
    });
    return;
  }
  toastLong('Ye browser mic nahi deta — Chrome me kholo (bestforcafe.vercel.app). WhatsApp ke andar wale browser me mic nahi chalta.', 8000);
}
function startVoiceRec(SR){
  try{
    var rec=new SR(); __voiceRec=rec;
    rec.lang='hi-IN'; rec.interimResults=false; rec.maxAlternatives=3; rec.continuous=false;
    var btn=document.getElementById('voiceBtn');
    if(btn){ btn.textContent='🎙️ Sun raha hoon… dobara dabao band karne ke liye'; btn.classList.add('listening'); }
    toastLong('Bolo — jaise "do cappuccino" ya "ek masala tea"…', 5000);
    rec.onresult=function(ev){
      var said='';
      try{ said=ev.results[0][0].transcript||''; }catch(e){}
      var items=parseVoiceOrder(said);
      if(!items.length){ toast('Samajh nahi aaya: "'+said+'" — phir se bolo, jaise "2 cappuccino".'); }
      else{
        var n=addVoiceItems(items);
        var summary=items.map(function(it){ var p=state.products.find(function(x){return x.id===it.pid;}); return it.qty+' × '+(p?p.name:'item'); }).join(', ');
        toast('Voice order: '+summary+' — bill me add ho gaya ✓');
        logAudit('Voice order: "'+said+'" → '+summary);
      }
      showModule('pos');
    };
    rec.onerror=function(ev){
      if(ev.error==='not-allowed'||ev.error==='service-not-allowed'){ toastLong('Mic permission Block hai — Chrome ⋮ → Settings → Site settings → Microphone → bestforcafe.vercel.app → Allow karo, phir dobara try karo.', 8000); }
      else { toast('Voice sun nahi paya ('+(ev.error||'error')+') — phir se try karo ya type karke add karo.'); }
      __voiceRec=null; showModule('pos');
    };
    rec.onend=function(){ __voiceRec=null; var b=document.getElementById('voiceBtn'); if(b){ b.classList.remove('listening'); } };
    rec.start();
  }catch(e){ __voiceRec=null; toast('Voice start nahi hua — type karke add karo.'); }
}
/* One-tap repeat of the last order + bestseller */
function repeatLastOrder(){
  var last=state.orders[0];
  if(!last){ toast('Abhi koi last order nahi hai — pehle ek order place karo.'); return; }
  var n=0;
  last.items.forEach(function(it){
    var p=state.products.find(function(x){return x.id===it.pid;}); if(!p) return;
    var ex=cart.find(function(l){return l.pid===it.pid&&l.variant===it.variant;});
    if(ex) ex.qty+=it.qty; else cart.push({pid:it.pid,name:p.name,variant:it.variant,price:it.price,qty:it.qty,cat:p.cat});
    n+=it.qty;
  });
  if(!n){ toast('Last order ke items ab menu me nahi hain.'); return; }
  toast('Last order repeat ho gaya — '+n+' item'+(n>1?'s':'')+' bill me add ✓ ('+last.num+')');
  logAudit('Repeat last order '+last.num+' — '+n+' items');
  showModule('pos');
}
function bestsellerProduct(){
  var pop={};
  state.orders.filter(function(o){return o.status!=='Cancelled';}).forEach(function(o){ o.items.forEach(function(it){ pop[it.name]=(pop[it.name]||0)+it.qty; }); });
  var best=null, mx=0;
  Object.keys(pop).forEach(function(k){ if(pop[k]>mx){ mx=pop[k]; best=k; } });
  var p=best? state.products.find(function(x){return x.name===best;}) : null;
  return p || state.products.find(function(x){return x.name==='Cappuccino';}) || state.products[0];
}
function addBestseller(){
  var p=bestsellerProduct(); if(!p) return;
  addToCart(p.id);
  toast('⭐ Bestseller: '+p.name+' add ho gaya');
}
/* Kitchen / Orders live timer — updates only the timer text, no full re-render */
function orderAgeText(whenMs){
  var s=Math.max(0, Math.floor((Date.now()-whenMs)/1000));
  if(s<60) return s+'s';
  var m=Math.floor(s/60);
  if(m<60) return m+'m '+(s%60)+'s';
  return Math.floor(m/60)+'h '+(m%60)+'m';
}
function orderAgeMs(o){ try{ return new Date(o.when).getTime(); }catch(e){ return Date.now(); } }
function tickOrderTimers(){
  document.querySelectorAll('.ord-timer').forEach(function(el){
    var w=parseInt(el.getAttribute('data-when'),10); if(!w) return;
    var ageMs=Date.now()-w;
    el.textContent='⏱ '+orderAgeText(w);
    var late=ageMs>=10*60*1000;
    el.classList.toggle('late', late);
    el.textContent='⏱ '+orderAgeText(w)+(late?' · LATE':'');
    var card=el.closest('.kcard'); if(card) card.classList.toggle('late', late);
  });
}
function startTimerTick(){
  tickOrderTimers();
  if(!window.__timerTick){ window.__timerTick=setInterval(tickOrderTimers, 1000); }
}
/* WhatsApp bill — opens wa.me with the full bill text, no number pre-filled */
function sendBillWhatsApp(id){
  var o = id ? state.orders.find(function(x){return x.id===id;}) : currentInvoice;
  if(!o){ toast('Pehle ek bill kholo.'); return; }
  var lines=[];
  lines.push('*'+state.biz.name+'* — Bill');
  lines.push('Order: '+o.num+' · '+o.inv);
  lines.push('Date: '+new Date(o.when).toLocaleString('en-IN'));
  lines.push('----------------------');
  o.items.forEach(function(it){ lines.push(it.qty+' × '+it.name+(it.variant?' ('+it.variant+')':'')+' — '+fmt(it.price*it.qty)); });
  lines.push('----------------------');
  lines.push('Subtotal: '+fmt(o.sub));
  if(o.disc) lines.push('Discount: −'+fmt(o.disc));
  lines.push('Tax: '+fmt(o.tax));
  lines.push('*TOTAL: '+fmt(o.total)+'*');
  lines.push('Status: '+o.payStatus);
  if(state.biz.upi) lines.push('Pay via UPI: '+state.biz.upi+' (Ref: '+o.num+')');
  lines.push('Thank you! Visit again — '+state.biz.name);
  window.open('https://wa.me/?text='+encodeURIComponent(lines.join('\n')), '_blank');
  toast('WhatsApp khul gaya — customer chuno aur bill bhej do 💬');
}
function requestPlan(name, price){
  state.subRequests.unshift({plan:name, amount:P(price), status:'Pending verification — no payment taken yet', when:new Date().toLocaleString('en-IN')});
  toast('Request recorded for '+name+'. The plan activates only after a verified payment.'); showModule('subscription');
}
function saveSettings(){
  if(!onceGuard('saveSettings', 2000)) return;
  state.biz.owner=(document.getElementById('sOwner')||{}).value||state.biz.owner;
  state.biz.ownerPhone=(document.getElementById('sOwnerPhone')||{}).value||state.biz.ownerPhone;
  state.biz.name=document.getElementById('sName').value||state.biz.name;
  state.biz.phone=document.getElementById('sPhone').value;
  state.biz.email=(document.getElementById('sEmail')||{}).value||'';
  state.biz.address=document.getElementById('sAddr').value;
  state.biz.gstin=document.getElementById('sGst').value;
  state.biz.upi=document.getElementById('sUpi').value;
  state.biz.upiName=document.getElementById('sUpiName').value;
  state.biz.taxPct=parseFloat(document.getElementById('sTax').value)||0;
  state.biz.servicePct=parseFloat(document.getElementById('sSvc').value)||0;
  try{ localStorage.setItem('cafeos-biz', JSON.stringify(state.biz)); }catch(e){}
  updateBizUI();
  logAudit('Settings saved — '+state.biz.name+', owner '+state.biz.owner+', UPI '+state.biz.upi+', tax '+state.biz.taxPct+'%');
  toast('Owner details save ho gaye ✓ Bills, sidebar aur QRs me nayi details dikhengi.');
  showModule('settings');
}
function exportCSV(){
  var rows=[['Order','Invoice','Type','Items','Subtotal','Tax','Total','Status','Payment']];
  state.orders.forEach(function(o){ rows.push([o.num,o.inv,o.type,o.items.reduce(function(s,i){return s+i.qty;},0),(o.sub/100),(o.tax/100),(o.total/100),o.status,o.payStatus]); });
  downloadText(rows.map(function(r){return r.join(',');}).join('\n'),'cafeos-sales.csv','text/csv');
  toast('Sales CSV downloaded.');
}
function askAI(){
  var q=(document.getElementById('aiQ').value||'').toLowerCase(), ans='';
  var low=state.ingredients.filter(function(i){return i.qty<=i.reorder;});
  var pop={}; state.orders.forEach(function(o){ o.items.forEach(function(it){ pop[it.name]=(pop[it.name]||0)+it.qty; }); });
  var top=Object.keys(pop).sort(function(a,b){return pop[b]-pop[a];})[0];
  var pend=state.orders.filter(function(o){return ['New','Accepted','Preparing'].indexOf(o.status)>=0;}).length;
  if(q.indexOf('sell')>=0||q.indexOf('sale')>=0||q.indexOf('today')>=0) ans='Today\'s recorded sales are '+fmt(todaySales())+' across '+state.orders.filter(function(o){return o.status!=='Cancelled';}).length+' orders.';
  else if(q.indexOf('most')>=0||q.indexOf('popular')>=0||q.indexOf('product')>=0) ans= top? ('Your best seller so far is '+top+' with '+pop[top]+' units sold.') : 'No products have sold yet in this session.';
  else if(q.indexOf('low')>=0||q.indexOf('stock')>=0||q.indexOf('ingredient')>=0) ans= low.length? ('Running low: '+low.map(function(i){return i.name+' ('+i.qty+' '+i.unit+')';}).join(', ')+'.') : 'Nothing is at or below its reorder level right now.';
  else if(q.indexOf('pending')>=0) ans='There are '+pend+' pending orders (New / Accepted / Preparing).';
  else ans='I answer from your live data. Try asking about today\'s sales, your best-selling product, low stock, or pending orders.';
  var log=document.getElementById('aiLog');
  log.innerHTML += '<div style="text-align:right"><span class="glass" style="padding:10px 14px;display:inline-block">'+esc(document.getElementById('aiQ').value)+'</span></div><div class="glass" style="padding:12px 14px;border-color:rgba(241,43,61,.4)">🤖 '+esc(ans)+'</div>';
  document.getElementById('aiQ').value='';
}
/* ================= UNIVERSAL EDITOR (Add / Edit / Photo) ================= */
var editorCfg=null, editorPhoto=null, editorHasPhoto=false, photoTarget=null;
function renderEditorPhoto(){
  var box=document.getElementById('edPhotoBox'); if(!box) return;
  if(editorPhoto){ box.innerHTML='<img src="'+editorPhoto+'" alt="Item photo">'; }
  else { box.innerHTML='<div class="none">📷<span>No photo — add karo</span></div>'; }
  var rm=document.getElementById('edPhotoRemove'); if(rm) rm.style.display = editorPhoto? '' : 'none';
}
function openEditor(cfg){
  editorCfg=cfg; editorHasPhoto=!!cfg.photo; editorPhoto = cfg.photo? (cfg.photo.get()||null) : null;
  document.getElementById('edTitle').textContent=cfg.title;
  document.getElementById('edPhotoWrap').style.display = editorHasPhoto? 'block':'none';
  renderEditorPhoto();
  document.getElementById('edFields').innerHTML = cfg.fields.map(function(f,ix){
    var v = f.value==null?'':f.value;
    if(f.type==='select'){
      return '<div class="ed-field"><label>'+esc(f.label)+'</label><select id="edf'+ix+'">'+f.options.map(function(o){ return '<option value="'+esc(o)+'"'+(String(o)===String(v)?' selected':'')+'>'+esc(o)+'</option>'; }).join('')+'</select></div>';
    }
    return '<div class="ed-field"><label>'+esc(f.label)+'</label><input id="edf'+ix+'" type="'+(f.type||'text')+'" value="'+esc(v)+'"'+(f.step?' step="'+f.step+'"':'')+(f.min!=null?' min="'+f.min+'"':'')+'></div>';
  }).join('');
  var del=document.getElementById('edDelete');
  del.style.display = cfg.onDelete? '' : 'none';
  del.textContent='Delete'; del.classList.remove('armed'); del.removeAttribute('data-armed');
  document.getElementById('editorModal').classList.add('open');
}
function closeEditor(){ document.getElementById('editorModal').classList.remove('open'); editorCfg=null; }
function saveEditor(){
  if(!editorCfg) return;
  var vals={};
  editorCfg.fields.forEach(function(f,ix){ var el=document.getElementById('edf'+ix); vals[f.key]= el? el.value : ''; });
  if(editorHasPhoto && editorCfg.photo) editorCfg.photo.set(editorPhoto||'');
  var cfg=editorCfg; closeEditor();
  cfg.onSave(vals);
}
function editorDelete(){
  var del=document.getElementById('edDelete');
  if(!del.getAttribute('data-armed')){ del.setAttribute('data-armed','1'); del.classList.add('armed'); del.textContent='Pakka Delete? Phir se dabao'; return; }
  var cfg=editorCfg; closeEditor(); if(cfg && cfg.onDelete) cfg.onDelete();
}
function editorPickPhoto(){ photoTarget='editor'; document.getElementById('photoFile').click(); }
function editorRemovePhoto(){ editorPhoto=null; renderEditorPhoto(); toast('Photo hata diya — Save dabane par apply hoga.'); }
document.getElementById('photoFile').addEventListener('change', function(ev){
  var file=ev.target.files && ev.target.files[0]; ev.target.value='';
  if(!file) return;
  var rd=new FileReader();
  rd.onload=function(){
    var img=new Image();
    img.onload=function(){
      var max=520, w=img.width, h=img.height, sc=Math.min(1, max/Math.max(w,h));
      var cv=document.createElement('canvas'); cv.width=Math.round(w*sc); cv.height=Math.round(h*sc);
      cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
      var url=cv.toDataURL('image/jpeg',0.82);
      if(photoTarget==='editor'){ editorPhoto=url; renderEditorPhoto(); toast('Photo lag gaya 📷 — Save dabao.'); }
      else if(photoTarget==='np'){ npPhoto=url; var i=document.getElementById('npPhotoInfo'); if(i) i.textContent='Photo ready ✓ ('+Math.round(url.length/1024)+' KB)'; var r=document.getElementById('npPhotoRemove'); if(r) r.style.display=''; toast('Photo ready 📷 — ab Add Product dabao.'); }
      photoTarget=null;
    };
    img.onerror=function(){ toast('Ye photo load nahi hui — dusri try karo.'); };
    img.src=rd.result;
  };
  rd.readAsDataURL(file);
});
/* ---- Per-module edit openers ---- */
function editProduct(id){
  var p=state.products.find(function(x){return x.id===id;}); if(!p) return;
  openEditor({
    title:'✏️ Edit Product — '+p.name,
    photo:{ get:function(){ return prodImg(p); }, set:function(url){ if(url){ p.img=url; } else { delete p.img; if(PROD_IMG[p.id]) delete PROD_IMG[p.id]; } } },
    fields:[
      {key:'name', label:'Product name', value:p.name},
      {key:'cat', label:'Category', type:'select', options:state.categories.slice(), value:p.cat},
      {key:'base', label:'Base price (₹)', type:'number', min:0, value:p.base},
      {key:'veg', label:'Type', type:'select', options:['Veg','Non-veg'], value:p.veg?'Veg':'Non-veg'},
      {key:'emoji', label:'Emoji icon', value:p.emoji}
    ],
    onSave:function(v){
      if(v.name.trim()) p.name=v.name.trim();
      p.cat=v.cat; p.base=Math.max(0, parseFloat(v.base)||0); p.veg=(v.veg==='Veg');
      if(v.emoji.trim()) p.emoji=v.emoji.trim();
      logAudit('Product edited: '+p.name); toast('✓ '+p.name+' update ho gaya — POS aur Menu mein bhi badal gaya.'); showModule('products');
    },
    onDelete:function(){
      state.products=state.products.filter(function(x){return x.id!==id;});
      cart=cart.filter(function(l){return l.pid!==id;});
      logAudit('Product deleted: '+p.name); toast(p.name+' delete ho gaya.'); showModule('products');
    }
  });
}
function editTable(n){
  var tb=state.tables.find(function(x){return x.n===n;}); if(!tb) return;
  openEditor({
    title:'✏️ Edit Table — '+tb.n,
    fields:[
      {key:'name', label:'Table name', value:tb.n},
      {key:'seats', label:'Seats', type:'number', min:1, value:tb.seats}
    ],
    onSave:function(v){
      var nn=v.name.trim()||tb.n;
      state.orders.forEach(function(o){ if(o.table===tb.n) o.table=nn; });
      tb.n=nn; tb.seats=Math.max(1, parseInt(v.seats)||tb.seats);
      logAudit('Table edited: '+nn); toast('✓ Table '+nn+' update ho gaya — uska QR bhi naye naam se banega.'); showModule('tables');
    },
    onDelete:function(){
      state.tables=state.tables.filter(function(x){return x!==tb;});
      logAudit('Table deleted: '+n); toast('Table '+n+' delete ho gaya.'); showModule('tables');
    }
  });
}
function editCustomer(ix){
  var c=state.customers[ix]; if(!c) return;
  openEditor({ title:'✏️ Edit Customer — '+c.name, fields:[
    {key:'name', label:'Customer name', value:c.name},
    {key:'phone', label:'Phone', value:c.phone||''},
    {key:'points', label:'Loyalty points', type:'number', min:0, value:c.points}
  ], onSave:function(v){ if(v.name.trim()) c.name=v.name.trim(); c.phone=v.phone; c.points=Math.max(0,parseInt(v.points)||0); toast('✓ Customer update ho gaya.'); showModule('customers'); },
  onDelete:function(){ state.customers.splice(ix,1); toast('Customer delete ho gaya.'); showModule('customers'); } });
}
function editSupplier(ix){
  var s=state.suppliers[ix]; if(!s) return;
  openEditor({ title:'✏️ Edit Supplier — '+s.name, fields:[
    {key:'name', label:'Supplier name', value:s.name},
    {key:'phone', label:'Phone', value:s.phone||''}
  ], onSave:function(v){ if(v.name.trim()) s.name=v.name.trim(); s.phone=v.phone; toast('✓ Supplier update ho gaya.'); showModule('suppliers'); },
  onDelete:function(){ state.suppliers.splice(ix,1); toast('Supplier delete ho gaya.'); showModule('suppliers'); } });
}
function editStaff(ix){
  var s=state.staff[ix]; if(!s) return;
  openEditor({ title:'✏️ Edit Staff — '+s.name, fields:[
    {key:'name', label:'Staff name', value:s.name},
    {key:'role', label:'Role', type:'select', options:['Owner','Manager','Cashier','Waiter','Kitchen'], value:s.role}
  ], onSave:function(v){ if(v.name.trim()) s.name=v.name.trim(); s.role=v.role; toast('✓ Staff update ho gaya.'); showModule('staff'); },
  onDelete:function(){ state.staff.splice(ix,1); toast('Staff member delete ho gaya.'); showModule('staff'); } });
}
function editExpense(ix){
  var e=state.expenses[ix]; if(!e) return;
  openEditor({ title:'✏️ Edit Expense', fields:[
    {key:'label', label:'Label', value:e.label},
    {key:'amount', label:'Amount (₹)', type:'number', min:0, value:e.amount}
  ], onSave:function(v){ if(v.label.trim()) e.label=v.label.trim(); e.amount=Math.max(0,parseFloat(v.amount)||0); toast('✓ Expense update ho gaya.'); showModule('expenses'); },
  onDelete:function(){ state.expenses.splice(ix,1); toast('Expense delete ho gaya.'); showModule('expenses'); } });
}
function editIngredient(ix){
  var i=state.ingredients[ix]; if(!i) return;
  openEditor({ title:'✏️ Edit Ingredient — '+i.name, fields:[
    {key:'name', label:'Ingredient name', value:i.name},
    {key:'qty', label:'Stock qty ('+i.unit+')', type:'number', min:0, step:'any', value:i.qty},
    {key:'reorder', label:'Reorder level ('+i.unit+')', type:'number', min:0, step:'any', value:i.reorder},
    {key:'costPer', label:'Cost per '+i.unit+' (₹)', type:'number', min:0, step:'any', value:i.costPer}
  ], onSave:function(v){
    var old=i.name; if(v.name.trim()) i.name=v.name.trim();
    if(i.name!==old){ state.products.forEach(function(p){ if(p.recipe[old]!=null){ p.recipe[i.name]=p.recipe[old]; delete p.recipe[old]; } }); }
    i.qty=Math.max(0,parseFloat(v.qty)||0); i.reorder=Math.max(0,parseFloat(v.reorder)||0); i.costPer=Math.max(0,parseFloat(v.costPer)||0);
    state.movements.unshift({item:i.name, change:0, unit:i.unit, reason:'Edited in Inventory', when:'Just now'});
    toast('✓ '+i.name+' update ho gaya.'); showModule('inventory');
  } });
}
function renameCategory(oldName){
  openEditor({ title:'✏️ Rename Category — '+oldName, fields:[
    {key:'name', label:'Category name', value:oldName}
  ], onSave:function(v){
    var nn=v.name.trim(); if(!nn||nn===oldName){ return; }
    var ix=state.categories.indexOf(oldName); if(ix>=0) state.categories[ix]=nn;
    state.products.forEach(function(p){ if(p.cat===oldName) p.cat=nn; });
    if(posFilter===oldName) posFilter=nn;
    toast('✓ Category ab "'+nn+'" hai — products bhi update ho gaye.'); showModule('products');
  },
  onDelete:function(){
    state.categories=state.categories.filter(function(c){return c!==oldName;});
    toast('Category "'+oldName+'" delete ho gayi. Uske products pehle jaise hi rahenge.'); showModule('products');
  } });
}
/* ---- Paste-any-link QR (modal + QR Center panel) ---- */
var lqTable='';
function openLinkQR(table){
  lqTable=table||'';
  document.getElementById('lqTitle').textContent = table? ('🔗 Table '+table+' QR — Paste Link') : '🔗 QR — Paste Link';
  document.getElementById('lqInput').value = menuUrl(table||'');
  document.getElementById('linkQrModal').classList.add('open');
  setTimeout(drawLinkQR, 60);
}
function drawLinkQR(){
  var inp=document.getElementById('lqInput'); if(!inp) return;
  var txt=inp.value.trim();
  document.getElementById('lqText').textContent = txt||'Link paste karo — QR yahan banega.';
  if(txt) drawQR(document.getElementById('lqCanvas'), txt, 220);
  var box=document.getElementById('lqBox'); if(box){ box.classList.remove('qr-flash'); void box.offsetWidth; box.classList.add('qr-flash'); }
}
function resetLinkQR(){ document.getElementById('lqInput').value=menuUrl(lqTable||''); drawLinkQR(); }
function dlLinkQR(){ var txt=document.getElementById('lqInput').value.trim(); if(!txt){ toast('Pehle link paste karo.'); return; } qrPNG(txt,function(u){ download(u,(lqTable?('table-'+lqTable+'-link-qr'):'link-qr')+'.png'); }); }
function initTableLinkQR(){
  var sel=document.getElementById('tlTable'); if(!sel) return;
  if(!sel.value && state.tables.length) sel.value=state.tables[0].n;
  tableLinkPreset();
}
function tableLinkPreset(){
  var sel=document.getElementById('tlTable'); if(!sel) return;
  var inp=document.getElementById('tlInput'); if(inp) inp.value=menuUrl(sel.value);
  drawTableLinkQR();
}
function drawTableLinkQR(){
  var inp=document.getElementById('tlInput'); if(!inp) return;
  var sel=document.getElementById('tlTable');
  var txt=inp.value.trim();
  var tt=document.getElementById('tlText'); if(tt) tt.textContent = txt||'Link paste karo — QR yahan banega.';
  var tn=document.getElementById('tlTableName'); if(tn) tn.textContent = sel? ('Table '+sel.value+' ke liye QR') : '';
  if(txt) drawQR(document.getElementById('tlCanvas'), txt, 200);
  var box=document.getElementById('tlBox'); if(box){ box.classList.remove('qr-flash'); void box.offsetWidth; box.classList.add('qr-flash'); }
}
function dlTableLinkQR(){
  var inp=document.getElementById('tlInput'); var txt=inp? inp.value.trim():'';
  if(!txt){ toast('Pehle link paste karo.'); return; }
  var sel=document.getElementById('tlTable');
  qrPNG(txt,function(u){ download(u,'table-'+(sel?sel.value:'qr')+'-link-qr.png'); });
}
/* Backdrop tap closes the new popups */
['editorModal','linkQrModal'].forEach(function(id){
  var m=document.getElementById(id);
  if(m) m.addEventListener('click', function(ev){ if(ev.target===m){ if(id==='editorModal') closeEditor(); else closeModal(id); } });
});

/* ================= GOOGLE LOGIN (Firebase Auth, project cafe-9baca) =================
   Firebase web apiKey is a public client config (not a secret). Google sign-in
   needs this domain in Firebase Console > Authentication > Settings >
   Authorized domains: bestforcafe.vercel.app (and bestforcafe.in). */
var googleUser = null;
var firebaseConfig = {
  apiKey: "AIzaSyBZbNsCvjNKTi0opKwKzdcd2xXDR3NxLzE",
  authDomain: "cafe-9baca.firebaseapp.com",
  projectId: "cafe-9baca",
  storageBucket: "cafe-9baca.firebasestorage.app",
  messagingSenderId: "432718958543",
  appId: "1:432718958543:web:3fcc24ef14cbfe63b4ccba",
  measurementId: "G-61MKL28P0S"
};
function updateGoogleUI(){
  var b = document.getElementById('loginBtn');
  var u = document.getElementById('googleUser');
  if(googleUser){
    if(b) b.textContent = '👤 ' + (googleUser.displayName || googleUser.email || 'My Account');
    if(u){ u.style.display=''; u.textContent = googleUser.email || ''; }
  } else {
    if(b) b.textContent = 'Login with Google';
    if(u){ u.style.display='none'; u.textContent=''; }
  }
  var gcard = document.getElementById('googleSettingsCard');
  if(gcard){
    gcard.innerHTML = googleUser
      ? '<h3>👤 Google Account</h3><p class="small">Signed in as <b>'+esc(googleUser.displayName||'')+'</b><br><span class="mut">'+esc(googleUser.email||'')+'</span></p><button class="btn" onclick="googleLogout()">Sign out</button>'
      : '<h3>👤 Google Account</h3><p class="small mut">Google se sign in karo — tumhara naam aur email yahan dikhega.</p><button class="btn red" onclick="googleLogin()">Sign in with Google</button>';
  }
  var card = document.getElementById('googleAccountCard');
  if(card){
    card.innerHTML = googleUser
      ? '<h3>👤 Google Account</h3><p class="small">Signed in as <b>'+esc(googleUser.displayName||'')+'</b><br><span class="mut">'+esc(googleUser.email||'')+'</span></p><button class="btn" onclick="googleLogout()">Sign out</button>'
      : '<h3>👤 Google Account</h3><p class="small mut">Google se sign in karo — tumhara naam aur email yahan dikhega.</p><button class="btn red" onclick="googleLogin()">Sign in with Google</button>';
  }
}
function googleLogin(){
  if(!onceGuard('googleLogin', 5000)) return;
  if(googleUser){ openApp('overview'); return; }
  if(!window.firebase || !firebase.auth){
    toast('Google login load nahi hua — internet check karke refresh karo.'); return;
  }
  try{
    if(!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  }catch(e){ /* already initialised */ }
  var provider = new firebase.auth.GoogleAuthProvider();
  firebase.auth().signInWithPopup(provider).then(function(result){
    googleUser = result.user;
    logAudit('Google login: ' + (googleUser.email||''));
    toast('Welcome, ' + (googleUser.displayName||googleUser.email) + ' 👋');
    updateGoogleUI();
    openApp('overview');
  }).catch(function(err){
    var msg = err && err.code==='auth/unauthorized-domain'
      ? 'Is domain ko Firebase Authorized domains me add karo: bestforcafe.vercel.app'
      : (err && err.message) ? err.message : 'Google login fail ho gaya.';
    toast(msg); alert(msg);
  });
}
function googleLogout(){
  if(!window.firebase || !firebase.auth || !firebase.apps.length){ googleUser=null; updateGoogleUI(); return; }
  firebase.auth().signOut().then(function(){
    googleUser=null; logAudit('Google sign out'); toast('Signed out.'); updateGoogleUI(); showModule('overview');
  });
}
try{
  if(window.firebase && !firebase.apps.length) firebase.initializeApp(firebaseConfig);
  if(window.firebase) firebase.auth().onAuthStateChanged(function(user){ googleUser=user; updateGoogleUI(); });
}catch(e){ /* Firebase CDN blocked — login button will show the error on tap */ }

loadPersistedBiz(); applyTheme(); updateBizUI();
buildNav();
if(document.readyState==='loading'){ document.addEventListener('DOMContentLoaded',function(){ initReveal(); animateCounters(document); updateGoogleUI(); applyTheme(); updateBizUI(); }); } else { initReveal(); animateCounters(document); updateGoogleUI(); applyTheme(); updateBizUI(); }
window.addEventListener('load',function(){ forceReveal(); setTimeout(function(){ animateCounters(document.getElementById('landingView')); },150); });
setTimeout(forceReveal,1800);
