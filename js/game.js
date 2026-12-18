// 《触摸时间：寒露·纸纹秋信》电影级视频主视觉四幕互动逻辑
(function () {
  const DATA = window.HANLU_DATA;
  const AUDIO = window.hanluAudio;

  const state = {
    currentAct: 0,
    seals: { dew: false, geese: false, tea: false, lantern: false },
    dialDeg: 165,
    dialLocked: false,
    seenDew: false,
    seenFrost: false,
    thermalSolved: false,
    geeseFound: new Set(),
    clamSolved: new Set(),
    chrysBloomed: false,
    leafYellow: false,
    leafRed: false,
    teaPicked: new Set(),
    chongyangSolved: false,
    workshopSelected: new Set(["dew", "geese", "tea", "lantern"]),
    selectedMottoIdx: 0
  };

  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove("show"), 3200);
  }

  function setSceneVideo(videoId, clipName, posterName) {
    const v = $(videoId);
    if (!v) return;
    const src = `assets/video/${clipName}.mp4`;
    const poster = `assets/scenes/${posterName}.jpg`;
    if (v.getAttribute("src") !== src) {
      v.setAttribute("poster", poster);
      v.setAttribute("src", src);
      v.load();
    }
    v.play().catch(() => {});
  }

  function unlockSeal(id) {
    if (state.seals[id]) return;
    state.seals[id] = true;
    AUDIO.playGuzhengChord();
    const info = DATA.seals.find((s) => s.id === id);
    showToast(`印成「${info ? info.name : id}」`);
    renderSealProgress();
    if (state.currentAct === 4) renderBookmarkCanvas();
  }

  function renderSealProgress() {
    const count = Object.values(state.seals).filter(Boolean).length;
    $("seal-count-label").textContent = `${count}/4`;

    const dock = $("hero-seal-dock");
    dock.querySelectorAll(".seal-medallion").forEach((n) => n.remove());
    DATA.seals.forEach((s) => {
      const div = document.createElement("div");
      div.className = "seal-medallion" + (state.seals[s.id] ? " unlocked" : "");
      div.innerHTML = `<img src="${s.img}" alt="${s.name}"><span>${s.name}</span>`;
      dock.appendChild(div);
    });

    DATA.seals.forEach((s) => {
      const nav = $(`nav-act-${s.act}`);
      if (nav) nav.classList.toggle("done", !!state.seals[s.id]);
    });
  }

  function switchScreen(actNum) {
    state.currentAct = actNum;
    AUDIO.stopVo();
    AUDIO.playClick(540);
    document.querySelectorAll(".screen").forEach((sc) => sc.classList.remove("active"));
    document.querySelectorAll(".act-pill").forEach((p) => p.classList.remove("active"));

    if (actNum === 0) {
      $("screen-title").classList.add("active");
      $("hero-video").play().catch(() => {});
    } else {
      $(`screen-act-${actNum}`).classList.add("active");
      const pill = $(`nav-act-${actNum}`);
      if (pill) pill.classList.add("active");
      if (actNum === 1) openAct1Sub("a");
      if (actNum === 2) openAct2Sub("a");
      if (actNum === 3) openAct3Sub("a");
      if (actNum === 4) openAct4Sub(state.chongyangSolved ? "b" : "a");
    }
  }

  // ==================== 第一幕：日晷拨盘 & 双窗调温 ====================
  function updateDialUI() {
    const d = ((Math.round(state.dialDeg) % 360) + 360) % 360;
    state.dialDeg = d;
    $("dial-img").style.transform = `rotate(${d - 195}deg)`;
    $("dial-deg-txt").textContent = `${d}度`;

    let nearest = DATA.solarTermsAroundHanlu[0];
    let minDiff = 999;
    DATA.solarTermsAroundHanlu.forEach((t) => {
      const diff = Math.abs(t.deg - d);
      if (diff < minDiff) { minDiff = diff; nearest = t; }
    });

    if (Math.abs(d - 195) <= 3) {
      $("dial-term-txt").textContent = "寒露 195度";
      $("dial-date-txt").textContent = "10月8日或9日";
      $("dial-ring").classList.add("locked");
      if (!state.dialLocked) {
        state.dialLocked = true;
        $("tab-1a").classList.add("cleared");
        AUDIO.playGuzhengChord();
        $("dial-title").textContent = "寒露已至，太阳到达黄经 195度";
        $("dial-feedback").textContent = "校准成功，请点击上方「一之乙 露与霜双窗调温」继续实验。";
        showToast("黄经 195度 校准成功，开启露霜双窗实验");
      }
    } else {
      $("dial-ring").classList.remove("locked");
      $("dial-term-txt").textContent = minDiff <= 7 ? nearest.name : "黄道行进";
      $("dial-date-txt").textContent = minDiff <= 7 ? nearest.date : `距寒露 ${Math.abs(195 - d)}度`;
      if (!state.dialLocked) {
        $("dial-feedback").textContent = d < 195
          ? `当前太阳黄经 ${d}度，继续顺时针拨动 ${195 - d}度 对准寒露（195度）。`
          : `当前太阳黄经 ${d}度，请逆时针回拨 ${d - 195}度 对准寒露（195度）。`;
      }
    }
  }

  function initDialDrag() {
    const ring = $("dial-ring");
    let dragging = false;
    let lastAngle = 0;

    function getAngle(e) {
      const r = ring.getBoundingClientRect();
      return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * (180 / Math.PI);
    }

    ring.addEventListener("pointerdown", (e) => {
      dragging = true;
      ring.setPointerCapture(e.pointerId);
      lastAngle = getAngle(e);
      AUDIO.startBgm();
    });
    ring.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const a = getAngle(e);
      let delta = a - lastAngle;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      lastAngle = a;
      state.dialDeg += delta;
      updateDialUI();
    });
    ring.addEventListener("pointerup", () => {
      if (dragging) AUDIO.playClick(620, 0.04);
      dragging = false;
    });

    $("dial-minus-15").onclick = () => { state.dialDeg -= 15; AUDIO.playClick(460); updateDialUI(); };
    $("dial-minus-1").onclick = () => { state.dialDeg -= 1; AUDIO.playClick(520); updateDialUI(); };
    $("dial-plus-1").onclick = () => { state.dialDeg += 1; AUDIO.playClick(580); updateDialUI(); };
    $("dial-plus-15").onclick = () => { state.dialDeg += 15; AUDIO.playClick(640); updateDialUI(); };
  }

  function openAct1Sub(sub) {
    $("tab-1a").classList.toggle("active", sub === "a");
    $("tab-1b").classList.toggle("active", sub === "b");
    $("stage-1a-prop").style.display = sub === "a" ? "flex" : "none";
    $("stage-1a-dock").style.display = sub === "a" ? "flex" : "none";
    $("stage-1b-dock").style.display = sub === "b" ? "flex" : "none";
    $("act1-thermal-fx").style.display = sub === "b" ? "grid" : "none";

    // 一之甲使用专为本幕生成的无旧日历盘干净石台原画 s02_clean.jpg；一之乙切为露霜双窗视频 s04.mp4
    $("act1-clean-bg").classList.toggle("hidden-source", sub !== "a");
    $("act1-video").classList.toggle("hidden-source", sub === "a");
    if (sub === "b") setSceneVideo("act1-video", "s04", "s04");

    $("act1-quote").textContent = sub === "a"
      ? "寒露通常在公历十月八日或九日到来，此时太阳到达黄经一百九十五度。"
      : "露是液态水珠，霜是水汽凝华形成的冰晶。寒露之后虽是霜降，初霜却因地而异，温润浙南常比北方来得更晚。";
    $("act1-vo-btn").onclick = () => AUDIO.playVo(sub === "a" ? 2 : 4);
  }

  function initThermalLab() {
    const slider = $("temp-slider");
    slider.addEventListener("input", () => {
      const t = parseInt(slider.value, 10);
      $("temp-val").textContent = t < 0 ? `零下${Math.abs(t)}度` : `${t}度`;
      if (t >= 1 && t <= 8) {
        $("fx-dew").style.opacity = "0.95";
        $("fx-frost").style.opacity = "0.08";
        $("thermal-desc").innerHTML = "<strong>露点达成 液态水珠</strong>：晴朗少风秋夜，草叶冷却至露点（1至8摄氏度），水汽遇冷凝成晶莹秋露。";
        if (!state.seenDew) {
          state.seenDew = true;
          AUDIO.playDewChime();
          $("flag-dew").textContent = "已完成：已观测露点凝珠（液态水）";
          $("flag-dew").style.color = "#8bc2b5";
        }
      } else if (t <= 0) {
        $("fx-dew").style.opacity = "0.12";
        $("fx-frost").style.opacity = "0.98";
        $("thermal-desc").innerHTML = "<strong>霜点达成 凝华冰晶</strong>：地表降至0摄氏度及以下，水汽直接凝华成霜；温润浙南初霜常远晚于北方。";
        if (!state.seenFrost) {
          state.seenFrost = true;
          AUDIO.playClick(820, 0.08);
          $("flag-frost").textContent = "已完成：已观测凝华成霜（固态冰晶）";
          $("flag-frost").style.color = "#9ad6ff";
        }
      } else {
        $("fx-dew").style.opacity = "0.1";
        $("fx-frost").style.opacity = "0";
        $("thermal-desc").textContent = "秋温尚暖（高于8摄氏度），请继续向左调低温度，先后探访露点与成霜。";
      }
      if (state.seenDew && state.seenFrost) $("thermal-quiz").style.display = "flex";
    });

    document.querySelectorAll("[data-tq]").forEach((btn) => {
      btn.onclick = () => {
        if (btn.dataset.tq === "correct") {
          btn.classList.add("correct");
          state.thermalSolved = true;
          $("tab-1b").classList.add("cleared");
          unlockSeal("dew");
        } else {
          btn.classList.add("wrong");
          AUDIO.playClick(260, 0.08);
          showToast("提示：浙南沿海温暖湿润，初霜比北方平原晚得多。");
        }
      };
    });
  }

  // ==================== 第二幕：三候寻物与辨真 ====================
  function openAct2Sub(sub) {
    ["a", "b", "c"].forEach((k) => {
      $(`tab-2${k}`).classList.toggle("active", sub === k);
      $(`stage-2${k}-dock`).style.display = sub === k ? (k === "b" ? "flex" : "flex") : "none";
    });
    const vidMap = { a: "s05", b: "s06", c: "s07" };
    const quoteMap = {
      a: "寒露初候，鸿雁来宾。雁群沿东亚海岸接续南迁，回应日照、食物与天气的变化，也为乐清湾写下秋深的消息。",
      b: "二候，雀入大水为蛤。这是古人的诗意想象，鸟并不会变成贝类。读节气，既赏物候之美，也分清诗意与科学事实。",
      c: "三候，菊有黄华。许多秋菊形成花芽，与秋分后日照缩短有关。秋天不只有凋零，也为晚开的花留了位置。"
    };
    const voMap = { a: 5, b: 6, c: 7 };
    setSceneVideo("act2-video", vidMap[sub], vidMap[sub]);
    $("act2-video").style.filter = sub === "c" && !state.chrysBloomed ? "brightness(0.84) saturate(0.82)" : "none";
    $("act2-quote").textContent = quoteMap[sub];
    $("act2-vo-btn").onclick = () => AUDIO.playVo(voMap[sub]);
    renderGeeseHotspots(sub === "a");
  }

  function renderGeeseHotspots(visible) {
    const layer = $("act2-hotspots");
    layer.innerHTML = "";
    if (!visible) return;
    DATA.geeseHotspots.forEach((h) => {
      const btn = document.createElement("button");
      btn.className = "gf-hotspot" + (state.geeseFound.has(h.id) ? " found" : "");
      btn.style.left = `${h.x}%`;
      btn.style.top = `${h.y}%`;
      btn.innerHTML = `<img src="assets/ui/icon_hotspot_lamp.png" alt=""><span>${h.label}</span>`;
      btn.title = h.title;
      btn.onclick = () => {
        state.geeseFound.add(h.id);
        AUDIO.playDewChime();
        $("h2a-title").textContent = `${h.title}（${state.geeseFound.size} / 3）`;
        $("h2a-body").textContent = h.detail;
        renderGeeseHotspots(true);
        if (state.geeseFound.size === 3) {
          $("tab-2a").classList.add("cleared");
          showToast("初候线索集齐，可切换至二候 雀入大水为蛤");
        }
      };
      layer.appendChild(btn);
    });
  }

  function initClamSorting() {
    const grid = $("clam-sort-grid");
    grid.innerHTML = "";
    DATA.clamSortCards.forEach((c) => {
      const card = document.createElement("div");
      card.className = "clam-slip";
      card.innerHTML = `
        <p>${c.text}</p>
        <div class="clam-slip-btns">
          <button data-pick="poetry">诗意想象</button>
          <button data-pick="science">科学事实</button>
        </div>
      `;
      card.querySelectorAll("button").forEach((b) => {
        b.onclick = () => {
          if (state.clamSolved.has(c.id)) return;
          if (b.dataset.pick === c.answer) {
            state.clamSolved.add(c.id);
            AUDIO.playDewChime();
            card.classList.add("solved");
            card.querySelector(".clam-slip-btns").innerHTML = `<span style="font-family:var(--font-sans);font-size:11px;color:#b8f0df;">已辨析：${c.explain}</span>`;
            if (state.clamSolved.size === DATA.clamSortCards.length) {
              $("tab-2b").classList.add("cleared");
              showToast("二候辨真完成，可步入三候 菊有黄华");
            }
          } else {
            AUDIO.playClick(260, 0.08);
            showToast("再辨一辨：这是古典诗意修辞，还是可验证的生物/生态事实？");
          }
        };
      });
      grid.appendChild(card);
    });
  }

  function initChrysanthemumLab() {
    const slider = $("daylight-slider");
    slider.addEventListener("input", () => {
      const hrs = parseInt(slider.value, 10) / 10;
      $("daylight-val").textContent = `${hrs.toFixed(1)}h`;
      const ratio = Math.max(0, Math.min(1, (14.5 - hrs) / 4.0));
      $("act2-video").style.filter = `brightness(${0.84 + ratio * 0.24}) saturate(${0.82 + ratio * 0.36})`;
      if (hrs <= 11.5) {
        $("h2c-body").innerHTML = `<strong>短日照触发 菊有黄华</strong>：日照缩至 ${hrs.toFixed(1)} 小时，诱发秋菊花芽分化，满园金菊渐次盛放。`;
        if (!state.chrysBloomed) {
          state.chrysBloomed = true;
          $("tab-2c").classList.add("cleared");
          unlockSeal("geese");
        }
      } else {
        $("h2c-body").textContent = `当前日照 ${hrs.toFixed(1)} 小时仍偏长，请向左调至 11.5 小时以下诱导秋菊成蕾。`;
      }
    });
  }

  // ==================== 第三幕：实拍感三态刻纸枫叶实验 & 采茶 ====================
  function openAct3Sub(sub) {
    $("tab-3a").classList.toggle("active", sub === "a");
    $("tab-3b").classList.toggle("active", sub === "b");
    $("stage-3a-prop").style.display = sub === "a" ? "flex" : "none";
    $("stage-3a-dock").style.display = sub === "a" ? "flex" : "none";
    $("stage-3b-dock").style.display = sub === "b" ? "flex" : "none";
    setSceneVideo("act3-video", sub === "a" ? "s08" : "s10", sub === "a" ? "s08" : "s10");
    $("act3-quote").textContent = sub === "a"
      ? "叶绿素逐渐减少，让黄色显露；一些树叶积累花青素，渐渐变红。秋色的浓淡，还受树种、海拔与温差影响。"
      : "浙南与雁荡山间的茶园，此时正逢秋茶采制。采期随茶树品种、海拔与天气而变。同一节气，山海各有滋味。";
    $("act3-vo-btn").onclick = () => AUDIO.playVo(sub === "a" ? 8 : 10);
    renderTeaBuds(sub === "b");
  }

  function initLeafLab() {
    const chl = $("chl-slider");
    const ant = $("ant-slider");
    function updateLeaf() {
      const c = parseInt(chl.value, 10);
      const a = parseInt(ant.value, 10);
      $("chl-val").textContent = `${c}%`;
      $("ant-val").textContent = `${a}%`;

      // 用三张真实乐清细纹刻纸枫叶标本（青绿/秋黄/朱红）做物理权重叠化，杜绝编程色块
      const wG = Math.max(0, Math.min(1, (c - 15) / 75));
      const wR = Math.max(0, Math.min(1, (a - 15) / 75)) * (1 - wG * 0.65);
      const wY = Math.max(0.05, (1 - wG) * (1 - wR * 0.8));

      $("maple-green").style.opacity = wG.toFixed(2);
      $("maple-yellow").style.opacity = Math.min(1, wY * 1.15).toFixed(2);
      $("maple-red").style.opacity = Math.min(1, wR * 1.15).toFixed(2);

      if (c <= 35 && a <= 35) {
        $("leaf-state-label").textContent = "鎏金黄叶，叶绿素降解，类胡萝卜素显露";
        if (!state.leafYellow) {
          state.leafYellow = true;
          AUDIO.playDewChime();
          $("flag-yellow").textContent = "已达成 鎏金黄叶（叶绿素衰减）";
          $("flag-yellow").style.color = "#fae09e";
        }
      } else if (c <= 30 && a >= 70) {
        $("leaf-state-label").textContent = "雁荡朱砂红枫，昼夜温差促花青素积累";
        if (!state.leafRed) {
          state.leafRed = true;
          AUDIO.playDewChime();
          $("flag-red").textContent = "已达成 雁荡红枫（花青素积累）";
          $("flag-red").style.color = "#ff8f82";
        }
      } else if (c > 55) {
        $("leaf-state-label").textContent = "青瓷绿叶，叶绿素仍占主导";
      } else {
        $("leaf-state-label").textContent = "秋色过渡，多种植物色素共显";
      }
      if (state.leafYellow && state.leafRed) $("tab-3a").classList.add("cleared");
    }
    chl.addEventListener("input", updateLeaf);
    ant.addEventListener("input", updateLeaf);
    updateLeaf();
  }

  function renderTeaBuds(visible) {
    const layer = $("act3-tea-layer");
    layer.innerHTML = "";
    if (!visible) return;
    DATA.teaBudSpots.forEach((pt, idx) => {
      const btn = document.createElement("button");
      btn.className = "gf-tea-bud" + (state.teaPicked.has(pt.id) ? " picked" : "");
      btn.style.left = `${pt.x}%`;
      btn.style.top = `${pt.y}%`;
      btn.innerHTML = `<img src="assets/ui/icon_tea_bud.png" alt="秋茶嫩芽">`;
      btn.title = `采摘第 ${idx + 1} 枚雁荡秋茶嫩芽`;
      btn.onclick = () => {
        if (state.teaPicked.has(pt.id)) return;
        state.teaPicked.add(pt.id);
        btn.classList.add("picked");
        AUDIO.playClick(760 + state.teaPicked.size * 65, 0.08);
        $("tea-count").textContent = state.teaPicked.size;
        $("tea-note").textContent = `已采入竹篓：${state.teaPicked.size} / 5 枚一芽一叶雁荡秋茶`;
        if (state.teaPicked.size === DATA.teaBudSpots.length) {
          $("tab-3b").classList.add("cleared");
          $("tea-note").textContent = "满篓清香，北方抢墒播冬麦，浙南晚稻采秋茶，同一节气山海各有滋味。";
          unlockSeal("tea");
        }
      };
      layer.appendChild(btn);
    });
  }

  // ==================== 第四幕：重阳历法 & 手账工坊 ====================
  function openAct4Sub(sub) {
    $("tab-4a").classList.toggle("active", sub === "a");
    $("tab-4b").classList.toggle("active", sub === "b");
    $("stage-4a-dock").style.display = sub === "a" ? "flex" : "none";
    $("stage-4b-body").style.display = sub === "b" ? "flex" : "none";
    $("act4-desk-bg").classList.toggle("hidden-source", sub !== "b");
    $("act4-video").classList.toggle("hidden-source", sub === "b");
    if (sub === "a") setSceneVideo("act4-video", "s11", "s11");
    $("act4-quote").textContent = sub === "a"
      ? "寒露常与重阳相近，登高赏菊，正添秋趣。但重阳按农历定日，与按太阳黄经推算的寒露并不年年重合，各有来历。"
      : "一刀细纹，一滴秋露，一行南雁，一畦新稻，都是寒露的消息。读懂节气，便懂得何时耕耘，何时收获，何时等待。";
    $("act4-vo-btn").onclick = () => AUDIO.playVo(sub === "a" ? 11 : 12);
    if (sub === "b") {
      renderWorkshopControls();
      renderBookmarkCanvas();
    }
  }

  function initChongyangQuiz() {
    document.querySelectorAll("[data-cq]").forEach((btn) => {
      btn.onclick = () => {
        if (btn.dataset.cq === "correct") {
          btn.classList.add("correct");
          state.chongyangSolved = true;
          $("tab-4a").classList.add("cleared");
          $("chongyang-fb").textContent = "准确！重阳依农历，寒露依太阳黄经 195度，故相近却不年年重合。请切换四之乙合印专属手账书签。";
          unlockSeal("lantern");
        } else {
          btn.classList.add("wrong");
          AUDIO.playClick(260, 0.08);
          $("chongyang-fb").textContent = "提示：二十四节气按太阳在黄道上的回归位置推算，属于阳历节律。";
        }
      };
    });
  }

  function renderWorkshopControls() {
    const grid = $("workshop-seals");
    grid.innerHTML = "";
    DATA.seals.forEach((s) => {
      const btn = document.createElement("button");
      btn.className = "seal-pick-btn" + (state.workshopSelected.has(s.id) ? " active" : "");
      btn.innerHTML = `<img src="${s.img}" alt="${s.name}"><span>${s.name}</span>`;
      btn.onclick = () => {
        if (state.workshopSelected.has(s.id)) state.workshopSelected.delete(s.id);
        else state.workshopSelected.add(s.id);
        AUDIO.playClick(620);
        renderWorkshopControls();
        renderBookmarkCanvas();
      };
      grid.appendChild(btn);
    });

    const txt = $("motto-preview-txt");
    if (txt) txt.textContent = DATA.mottos[state.selectedMottoIdx];
    const prev = $("motto-prev"), next = $("motto-next");
    if (prev && !prev._bound) {
      prev._bound = true;
      prev.onclick = () => {
        state.selectedMottoIdx = (state.selectedMottoIdx - 1 + DATA.mottos.length) % DATA.mottos.length;
        AUDIO.playClick(520);
        $("motto-preview-txt").textContent = DATA.mottos[state.selectedMottoIdx];
        renderBookmarkCanvas();
      };
      next.onclick = () => {
        state.selectedMottoIdx = (state.selectedMottoIdx + 1) % DATA.mottos.length;
        AUDIO.playClick(600);
        $("motto-preview-txt").textContent = DATA.mottos[state.selectedMottoIdx];
        renderBookmarkCanvas();
      };
    }
  }

  function loadImg(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  async function renderBookmarkCanvas() {
    const canvas = $("bookmark-preview");
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;

    ctx.clearRect(0, 0, W, H);

    // Warm cream accordion paper-cut keepsake card (soft shadow + rounded corners, zero boxy dark background)
    ctx.save();
    ctx.shadowColor = "rgba(28, 16, 8, 0.42)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 12;
    const cardGrad = ctx.createLinearGradient(16, 16, W - 16, H - 16);
    cardGrad.addColorStop(0, "#fcf6e8");
    cardGrad.addColorStop(0.52, "#f7ecda");
    cardGrad.addColorStop(1, "#efe0c4");
    ctx.fillStyle = cardGrad;
    ctx.beginPath();
    ctx.roundRect(18, 18, W - 36, H - 36, 26);
    ctx.fill();
    ctx.restore();

    // Subtle paper fiber horizontal grain + brass hairline border
    ctx.save();
    ctx.strokeStyle = "rgba(196, 146, 56, 0.65)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(30, 30, W - 60, H - 60, 18);
    ctx.stroke();

    ctx.strokeStyle = "rgba(28, 62, 92, 0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(38, 38, W - 76, H - 76, 14);
    ctx.stroke();
    ctx.restore();

    const bg = await loadImg("assets/scenes/s12.jpg");
    if (bg) {
      const dx = 52, dy = 52, dw = 736, dh = H - 104;
      const srcRatio = bg.width / bg.height;
      const dstRatio = dw / dh;
      let sx = 0, sy = 0, sw = bg.width, sh = bg.height;
      if (srcRatio > dstRatio) {
        sw = bg.height * dstRatio;
        sx = (bg.width - sw) / 2;
      } else {
        sh = bg.width / dstRatio;
        sy = (bg.height - sh) / 2;
      }
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(dx, dy, dw, dh, 14);
      ctx.clip();
      ctx.drawImage(bg, sx, sy, sw, sh, dx, dy, dw, dh);
      ctx.restore();

      ctx.strokeStyle = "rgba(182, 134, 48, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(dx, dy, dw, dh, 14);
      ctx.stroke();
    }

    // Red cinnabar chop seal (rounded carving, zero vertical divider line)
    ctx.fillStyle = "#c93228";
    ctx.beginPath();
    ctx.roundRect(844, 62, 74, 34, 8);
    ctx.fill();
    ctx.fillStyle = "#fbf4e3";
    ctx.font = 'bold 18px "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText("寒露", 861, 86);

    ctx.fillStyle = "#162f4a";
    ctx.font = 'bold 40px "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText("触摸时间", 842, 150);
    ctx.fillStyle = "#8a5a26";
    ctx.font = '17px "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText("寒露 纸纹秋信 太阳黄经 195度", 842, 186);

    const chosen = DATA.seals.filter((s) => state.workshopSelected.has(s.id));
    for (let i = 0; i < chosen.length; i++) {
      const s = chosen[i];
      const img = await loadImg(s.img);
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cx = 928 + col * 194;
      const cy = 286 + row * 148;
      if (img) ctx.drawImage(img, cx - 56, cy - 56, 112, 112);
      ctx.fillStyle = "#162f4a";
      ctx.font = '15px "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText(s.name, cx, cy + 74);
      ctx.textAlign = "left";
    }

    const motto = DATA.mottos[state.selectedMottoIdx] || DATA.mottos[0];
    ctx.fillStyle = "#2b3e52";
    ctx.font = '16px "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(motto.slice(0, 20), 844, 588);
    if (motto.length > 20) ctx.fillText(motto.slice(20), 844, 616);

    ctx.fillStyle = "rgba(22,47,74,0.52)";
    ctx.font = '12px "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText("浙江乐清细纹刻纸 二十四节气数字互动体验手账", 844, 654);
  }

  function initCodex() {
    const cGrid = $("codex-chars");
    DATA.characters.forEach((ch) => {
      const d = document.createElement("div");
      d.className = "codex-item";
      d.innerHTML = `<div style="font-size:11px;color:var(--gold);">${ch.role}</div><h4>${ch.name}</h4><p>${ch.desc}</p>`;
      cGrid.appendChild(d);
    });
    const pGrid = $("codex-patterns");
    DATA.patterns.forEach((pt) => {
      const d = document.createElement("div");
      d.className = "codex-item";
      d.innerHTML = `<div style="font-size:11px;color:var(--celadon-soft);">${pt.spec}</div><h4>${pt.name}</h4><p>${pt.desc}</p>`;
      pGrid.appendChild(d);
    });
  }

  function openModal(id) {
    $(id).classList.add("open");
    if (id === "modal-film") { AUDIO.bgm.pause(); AUDIO.stopVo(); }
  }
  function closeModal(id) {
    $(id).classList.remove("open");
    if (id === "modal-film") {
      $("full-film-video").pause();
      if (!AUDIO.muted && AUDIO.bgmPlaying) AUDIO.bgm.play().catch(() => {});
    }
  }

  function bootstrap() {
    renderSealProgress();
    initDialDrag();
    updateDialUI();
    initThermalLab();
    initClamSorting();
    initChrysanthemumLab();
    initLeafLab();
    initChongyangQuiz();
    initCodex();

    $("btn-home").onclick = () => switchScreen(0);
    $("btn-back-home").onclick = () => switchScreen(0);
    $("btn-start-journey").onclick = () => { AUDIO.startBgm(); switchScreen(1); };
    $("btn-open-film-hero").onclick = () => openModal("modal-film");
    $("btn-open-codex-hero").onclick = () => openModal("modal-codex");
    $("btn-film").onclick = () => openModal("modal-film");
    $("btn-codex").onclick = () => openModal("modal-codex");
    $("btn-about").onclick = () => openModal("modal-about");
    $("btn-watch-full-end").onclick = () => openModal("modal-film");

    // 全局自定义灯彩点击波纹动效（所有按钮与交互点均有反馈）
    $("stage").addEventListener("pointerdown", (e) => {
      if (!e.target.closest("button, .dial-ring-wrap, .brand-mark")) return;
      const r = $("stage").getBoundingClientRect();
      const rip = document.createElement("span");
      rip.className = "lantern-ripple";
      rip.style.left = `${e.clientX - r.left}px`;
      rip.style.top = `${e.clientY - r.top}px`;
      $("stage").appendChild(rip);
      setTimeout(() => rip.remove(), 700);
    });

    function toggleDepthInspect(force) {
      const st = $("stage");
      const on = typeof force === "boolean"
        ? (st.classList.toggle("depth-inspect-active", force), force)
        : st.classList.toggle("depth-inspect-active");
      const btn = $("btn-depth");
      if (btn) {
        btn.classList.toggle("active", on);
        const sp = btn.querySelector("span");
        if (sp) sp.textContent = on ? "合拢景深" : "四层景深";
      }
    }

    if ($("btn-depth")) $("btn-depth").onclick = () => toggleDepthInspect();
    if ($("btn-exit-depth")) $("btn-exit-depth").onclick = () => toggleDepthInspect(false);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && $("stage").classList.contains("depth-inspect-active")) {
        toggleDepthInspect(false);
      }
    });

    $("btn-light").onclick = () => {
      if (!window.paperLighting) return;
      const on = window.paperLighting.toggle();
      const sp = $("btn-light").querySelector("span");
      if (sp) sp.textContent = on ? "法线打光" : "原片直出";
      $("btn-light").classList.toggle("active", on);
      $("btn-light").classList.toggle("muted", !on);
    };

    $("btn-pure").onclick = () => {
      const on = $("stage").classList.toggle("pure-view");
      const sp = $("btn-pure").querySelector("span");
      if (sp) sp.textContent = on ? "恢复交互" : "纯净赏画";
      $("btn-pure").classList.toggle("active", on);
    };

    $("btn-audio").onclick = () => {
      const m = AUDIO.toggleMute();
      const sp = $("btn-audio").querySelector("span");
      if (sp) sp.textContent = m ? "静音中" : "丝竹开";
      $("btn-audio").classList.toggle("active", !m);
      $("btn-audio").classList.toggle("muted", m);
    };

    document.querySelectorAll(".act-pill").forEach((p) => {
      p.onclick = () => { AUDIO.startBgm(); switchScreen(parseInt(p.dataset.act, 10)); };
    });
    document.querySelectorAll("[data-close-modal]").forEach((b) => {
      b.onclick = () => closeModal(b.dataset.closeModal);
    });

    $("tab-1a").onclick = () => openAct1Sub("a");
    $("tab-1b").onclick = () => openAct1Sub("b");
    $("tab-2a").onclick = () => openAct2Sub("a");
    $("tab-2b").onclick = () => openAct2Sub("b");
    $("tab-2c").onclick = () => openAct2Sub("c");
    $("tab-3a").onclick = () => openAct3Sub("a");
    $("tab-3b").onclick = () => openAct3Sub("b");
    $("tab-4a").onclick = () => openAct4Sub("a");
    $("tab-4b").onclick = () => openAct4Sub("b");

    $("btn-act1-next").onclick = () => switchScreen(2);
    $("btn-act2-next").onclick = () => switchScreen(3);
    $("btn-act3-next").onclick = () => switchScreen(4);

    $("btn-download-bookmark").onclick = () => {
      try {
        const url = $("bookmark-preview").toDataURL("image/png");
        const a = document.createElement("a");
        a.href = url;
        a.download = "触摸时间_寒露纸纹秋信_专属刻纸书签.png";
        a.click();
        showToast("已保存专属寒露刻纸书签图片");
      } catch (err) {
        showToast("请通过 start_game.bat 本地服务或在线链接打开以启用一键导出。");
      }
    };
  }

  document.addEventListener("DOMContentLoaded", bootstrap);
})();
