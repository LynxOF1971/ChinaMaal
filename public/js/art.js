/*
  ChinaMaal – product illustrations (used until real product photos are added).
  Each entry is a function that takes a unique id suffix, so gradients never clash on one page.
  To use a real photo instead, set `image` for the product in products.js.
*/
(function () {
  function lg(id, a, b, horizontal) {
    return '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (horizontal ? 1 : 0) + '" y2="' + (horizontal ? 0 : 1) + '">' +
      '<stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient>';
  }
  function rg(id, a, b) {
    return '<radialGradient id="' + id + '" cx=".4" cy=".35" r=".7">' +
      '<stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></radialGradient>';
  }
  function svg(defs, body) {
    return '<svg class="art" viewBox="0 0 120 120" aria-hidden="true"><defs>' + defs + '</defs>' +
      '<ellipse class="art-shadow" cx="60" cy="107" rx="32" ry="4.5" fill="#03302a" opacity=".13"/>' +
      '<g class="art-body">' + body + '</g></svg>';
  }
  var TEE = "M44 30 L30 38 L36 52 L42 49 V96 H78 V49 L84 52 L90 38 L76 30 C73 36 67 39 60 39 C53 39 47 36 44 30 Z";

  window.PRODUCT_ART = {
    earbuds: function (u) {
      var bud = function (x, rot) {
        return '<g transform="rotate(' + rot + ' ' + x + ' 42)">' +
          '<rect x="' + (x - 4) + '" y="36" width="8" height="26" rx="4" fill="url(#eb' + u + ')" stroke="#c9d2cf"/>' +
          '<circle cx="' + x + '" cy="33" r="11" fill="url(#eb' + u + ')" stroke="#c9d2cf"/>' +
          '<circle cx="' + x + '" cy="33" r="4.5" fill="#33413e"/></g>';
      };
      return svg(lg("ec" + u, "#ffffff", "#dbe2df") + lg("eb" + u, "#ffffff", "#cfd8d4"),
        '<rect x="28" y="54" width="64" height="48" rx="22" fill="url(#ec' + u + ')" stroke="#c9d2cf"/>' +
        '<path d="M30 70h60" stroke="#c9d2cf" stroke-width="1.5"/>' +
        '<circle cx="60" cy="86" r="2.4" fill="#8cc63f"/>' +
        bud(46, -14) + bud(74, 14));
    },

    watch: function (u) {
      return svg(lg("ws" + u, "#2b3a37", "#12201d") + lg("wd" + u, "#0f3d35", "#062520"),
        '<rect x="44" y="10" width="32" height="40" rx="9" fill="url(#ws' + u + ')"/>' +
        '<rect x="44" y="70" width="32" height="34" rx="9" fill="url(#ws' + u + ')"/>' +
        '<rect x="32" y="30" width="56" height="60" rx="18" fill="#1b2624" stroke="#3d4c49" stroke-width="2"/>' +
        '<rect x="38" y="36" width="44" height="48" rx="13" fill="url(#wd' + u + ')"/>' +
        '<circle cx="60" cy="57" r="13" fill="none" stroke="#21463f" stroke-width="3.5"/>' +
        '<circle cx="60" cy="57" r="13" fill="none" stroke="#8cc63f" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="58 82" transform="rotate(-90 60 57)"/>' +
        '<path d="M56 56.5a2.4 2.4 0 0 1 4-1.8 2.4 2.4 0 0 1 4 1.8c0 2.6-4 5-4 5s-4-2.4-4-5z" fill="#ff6b81"/>' +
        '<rect x="48" y="75" width="24" height="3" rx="1.5" fill="#2f5a52"/>' +
        '<rect x="48" y="75" width="15" height="3" rx="1.5" fill="#8cc63f"/>' +
        '<rect x="87" y="50" width="5" height="12" rx="2.5" fill="#3d4c49"/>');
    },

    projector: function (u) {
      return svg(lg("pb" + u, "#ffffff", "#d6dedb") + rg("pl" + u, "#9be3ff", "#0b1f2a"),
        '<rect x="18" y="44" width="84" height="50" rx="16" fill="url(#pb' + u + ')" stroke="#c9d2cf"/>' +
        '<rect x="58" y="53" width="34" height="6" rx="3" fill="#e4eae7"/>' +
        '<circle cx="64" cy="71" r="3" fill="#c9d2cf"/><circle cx="74" cy="71" r="3" fill="#c9d2cf"/>' +
        '<circle cx="84" cy="71" r="3" fill="#8cc63f"/>' +
        '<circle cx="38" cy="69" r="17" fill="#23302d"/>' +
        '<circle cx="38" cy="69" r="12" fill="url(#pl' + u + ')"/>' +
        '<circle cx="34" cy="65" r="3.5" fill="#fff" opacity=".75"/>' +
        '<path d="M62 84h28M62 88h28" stroke="#c9d2cf" stroke-width="2" stroke-linecap="round"/>' +
        '<rect x="28" y="93" width="10" height="7" rx="2" fill="#9aa6a2"/><rect x="82" y="93" width="10" height="7" rx="2" fill="#9aa6a2"/>');
    },

    lamp: function (u) {
      return svg(lg("lm" + u, "#3a4a47", "#182321") +
        '<linearGradient id="ll' + u + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe59a" stop-opacity=".95"/><stop offset="1" stop-color="#ffe59a" stop-opacity="0"/></linearGradient>',
        '<path d="M72 42 L50 104 L108 104 L86 38 Z" fill="url(#ll' + u + ')"/>' +
        '<rect x="20" y="96" width="36" height="8" rx="4" fill="url(#lm' + u + ')"/>' +
        '<path d="M38 96 L46 54 L74 36" fill="none" stroke="#2a3836" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<circle cx="46" cy="54" r="5" fill="#8cc63f"/>' +
        '<g transform="rotate(22 78 32)"><rect x="62" y="24" width="34" height="14" rx="7" fill="url(#lm' + u + ')"/>' +
        '<rect x="65" y="35" width="28" height="4" rx="2" fill="#fff3c4"/></g>');
    },

    blender: function (u) {
      return svg(lg("bj" + u, "#f3fbe9", "#cfeab0") + lg("bb" + u, "#2b3a37", "#0f1b19"),
        '<rect x="40" y="84" width="40" height="20" rx="8" fill="url(#bb' + u + ')"/>' +
        '<circle cx="60" cy="94" r="4" fill="#8cc63f"/>' +
        '<path d="M42 32 h36 l-3 52 h-30 z" fill="url(#bj' + u + ')" stroke="#a9cf82" stroke-width="1.5"/>' +
        '<path d="M43.6 54 h32.8 l-1.8 30 h-29.2 z" fill="#8cc63f" opacity=".8"/>' +
        '<circle cx="54" cy="66" r="5" fill="#ff8a65"/><circle cx="66" cy="72" r="4" fill="#ffd54f"/><circle cx="57" cy="78" r="3.5" fill="#e57373"/>' +
        '<rect x="40" y="24" width="40" height="10" rx="5" fill="url(#bb' + u + ')"/>' +
        '<rect x="56" y="15" width="8" height="11" rx="3" fill="#2b3a37"/>' +
        '<path d="M48 38 v40" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/>');
    },

    knives: function (u) {
      var handle = function (x, y) {
        return '<g transform="rotate(-13 ' + x + ' ' + y + ')"><rect x="' + (x - 4.5) + '" y="' + (y - 30) + '" width="9" height="32" rx="4.5" fill="#1e2a28"/>' +
          '<circle cx="' + x + '" cy="' + (y - 20) + '" r="1.4" fill="#c9d2cf"/><circle cx="' + x + '" cy="' + (y - 11) + '" r="1.4" fill="#c9d2cf"/></g>';
      };
      return svg(lg("kw" + u, "#d39a63", "#8a5428") + lg("kb" + u, "#f6f8f8", "#aab5b2", true),
        handle(38, 51) + handle(48, 48.6) + handle(58, 46.2) + handle(68, 43.8) +
        '<path d="M30 52 L80 40 L92 102 L34 102 Z" fill="url(#kw' + u + ')"/>' +
        '<path d="M30 52 L80 40" stroke="#e7b682" stroke-width="2"/>' +
        '<path d="M86 30 L97 33 L99 88 Q94 94 90 88 Z" fill="url(#kb' + u + ')" stroke="#9aa6a2"/>' +
        '<rect x="86" y="12" width="11" height="21" rx="4.5" fill="#1e2a28"/>');
    },

    sneaker: function (u) {
      return svg(lg("su" + u, "#ffffff", "#dde5e2"),
        '<path d="M14 84 h88 a8 8 0 0 1 0 15 H22 a8 8 0 0 1 -8 -8 z" fill="#fff" stroke="#cfd8d4"/>' +
        '<path d="M18 93 h84" stroke="#8cc63f" stroke-width="3"/>' +
        '<path d="M18 84 C18 66 24 52 40 48 L56 44 C62 56 74 62 92 66 C102 68 106 76 104 84 Z" fill="url(#su' + u + ')" stroke="#cfd8d4"/>' +
        '<path d="M18 84 C18 70 22 60 30 54 L35 84 Z" fill="#03302a"/>' +
        '<path d="M40 77 C56 75 72 69 90 71" stroke="#8cc63f" stroke-width="5" fill="none" stroke-linecap="round"/>' +
        '<path d="M50 52 l8 6 M57 50 l8 6 M64 53 l8 6" stroke="#03302a" stroke-width="2.5" stroke-linecap="round"/>' +
        '<path d="M40 48 C44 42 52 42 56 44" stroke="#03302a" stroke-width="3" fill="none" stroke-linecap="round"/>');
    },

    handbag: function (u) {
      return svg(lg("hb" + u, "#f7aebd", "#d9667f") + lg("hf" + u, "#ec8ea1", "#c24f69"),
        '<path d="M40 52 C40 22 80 22 80 52" fill="none" stroke="#c24f69" stroke-width="6" stroke-linecap="round"/>' +
        '<path d="M26 50 h68 l6 42 a10 10 0 0 1 -10 10 H30 a10 10 0 0 1 -10 -10 z" fill="url(#hb' + u + ')"/>' +
        '<path d="M26 50 h68 l-4 22 C80 80 40 80 30 72 z" fill="url(#hf' + u + ')"/>' +
        '<rect x="54" y="68" width="12" height="9" rx="2.5" fill="#f4c542" stroke="#c99a1a"/>' +
        '<path d="M32 58 C34 64 36 66 40 68" stroke="#fff" opacity=".45" stroke-width="3" fill="none" stroke-linecap="round"/>');
    },

    tshirt: function (u) {
      return svg(lg("tt" + u, "#ffffff", "#e0e7e4"),
        '<path d="' + TEE + '" transform="translate(-13 -5)" fill="#0a4138"/>' +
        '<path d="' + TEE + '" transform="translate(13 -5)" fill="#8cc63f"/>' +
        '<path d="' + TEE + '" fill="url(#tt' + u + ')" stroke="#cfd8d4"/>' +
        '<path d="M48 31 C52 37 68 37 72 31" stroke="#cfd8d4" fill="none" stroke-width="2"/>');
    },

    carholder: function (u) {
      return svg(lg("cs" + u, "#a8e063", "#2c8c7a"),
        '<rect x="50" y="92" width="20" height="14" rx="4" fill="#2b3a37"/>' +
        '<path d="M50 103h-9M70 103h9" stroke="#2b3a37" stroke-width="4" stroke-linecap="round"/>' +
        '<rect x="34" y="12" width="52" height="84" rx="10" fill="#1b2624"/>' +
        '<rect x="38" y="16" width="44" height="76" rx="7" fill="url(#cs' + u + ')"/>' +
        '<path d="M42 72 C52 62 60 66 70 52 S78 38 80 32" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".9"/>' +
        '<circle cx="70" cy="52" r="4.5" fill="#ff6b6b" stroke="#fff" stroke-width="1.5"/>');
    },

    phonestand: function (u) {
      return svg(lg("pa" + u, "#eef1f0", "#a6b1ad") + lg("ps" + u, "#8cc63f", "#0a4138"),
        '<path d="M70 98 L56 46" stroke="url(#pa' + u + ')" stroke-width="8" stroke-linecap="round"/>' +
        '<g transform="rotate(-14 56 64)"><rect x="40" y="18" width="40" height="74" rx="9" fill="#1b2624"/>' +
        '<rect x="43" y="21" width="34" height="68" rx="6.5" fill="url(#ps' + u + ')"/>' +
        '<circle cx="60" cy="55" r="10" fill="#fff" opacity=".25"/><path d="M57 50 l9 5 -9 5z" fill="#fff"/></g>' +
        '<path d="M28 98 h64 l-4 7 H32 z" fill="url(#pa' + u + ')"/>' +
        '<path d="M36 98 l3 -9" stroke="#a6b1ad" stroke-width="5" stroke-linecap="round"/>');
    },

    trimmer: function (u) {
      return svg(lg("tb" + u, "#34433f", "#101a18") + lg("th" + u, "#f6f8f8", "#a6b1ad", true),
        '<g transform="rotate(-18 60 60)">' +
        '<rect x="46" y="30" width="28" height="74" rx="14" fill="url(#tb' + u + ')"/>' +
        '<rect x="42" y="16" width="36" height="16" rx="5" fill="url(#th' + u + ')" stroke="#9aa6a2"/>' +
        '<path d="M46 16v-5M51 16v-5M56 16v-5M61 16v-5M66 16v-5M71 16v-5M76 16v-5" stroke="#9aa6a2" stroke-width="2" stroke-linecap="round"/>' +
        '<rect x="56" y="50" width="8" height="16" rx="4" fill="#8cc63f"/>' +
        '<path d="M52 80h16M52 85h16M52 90h16" stroke="#3d4c49" stroke-width="2" stroke-linecap="round"/></g>');
    }
  };
})();
