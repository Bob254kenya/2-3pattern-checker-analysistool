const volatilities = {
  vol: [
    "1HZ10V",
    "1HZ15V",
    "1HZ25V",
    "1HZ30V",
    "1HZ50V",
    "1HZ75V",
    "1HZ90V",
    "1HZ100V",
    "R_10",
    "R_25",
    "R_50",
    "R_75",
    "R_100",
  ],
  jump: ["JD10", "JD25", "JD50", "JD75", "JD100"],
  bull: ["RDBULL"],
  bear: ["RDBEAR"],
};

const contractTypeSelect = document.getElementById("contractType");
const marketGroupSelect = document.getElementById("marketGroup");
const patternLengthSelect = document.getElementById("patternLength");

let contractType = contractTypeSelect.value;
let currentGroup = marketGroupSelect.value;
let patternLength = parseInt(patternLengthSelect.value);

const volGrid = document.getElementById("volGrid");
const ticksMap = {};
const activeDigitMap = {};

contractTypeSelect.onchange = () => {
  contractType = contractTypeSelect.value;
  updateAll();
};
marketGroupSelect.onchange = () => {
  currentGroup = marketGroupSelect.value;
  loadGroup(currentGroup);
};
patternLengthSelect.onchange = () => {
  patternLength = parseInt(patternLengthSelect.value);
  updateAll();
};

function createVolContainer(symbol) {
  const div = document.createElement("div");
  div.className = "vol-container";
  div.innerHTML = `
    <div class="vol-title">${symbol}</div>
    <div class="prediction-box" id="signal-${symbol}">Loading ticks...</div>
    <div class="comparison-box" id="compare-${symbol}"></div>
    <div class="last-digits" id="digits-${symbol}"></div>
    <div class="digit-buttons" id="buttons-${symbol}"></div>
    <div class="frequency-box" id="freq-${symbol}">Loading...</div>
    <div class="special-box" id="special-${symbol}"></div>
    <div class="pattern-box" id="patterns-${symbol}">Loading patterns...</div>
  `;
  volGrid.appendChild(div);
  createDigitButtons(symbol);
}

function createDigitButtons(symbol) {
  const btnBox = document.getElementById(`buttons-${symbol}`);
  btnBox.innerHTML = "";
  for (let i = 0; i <= 9; i++) {
    const btn = document.createElement("button");
    btn.textContent = i;
    btn.classList.add("digit-btn");
    btn.addEventListener("click", () => handleDigitClick(symbol, i));
    btnBox.appendChild(btn);
  }
}

function handleDigitClick(symbol, selectedDigit) {
  const btns = document.querySelectorAll(`#buttons-${symbol} .digit-btn`);
  btns.forEach((b) => b.classList.remove("active"));
  const clicked = [...btns].find(
    (b) => parseInt(b.textContent) === selectedDigit
  );
  if (clicked) clicked.classList.add("active");
  activeDigitMap[symbol] = selectedDigit;
  if (ticksMap[symbol]) {
    updateVolContainer(symbol, ticksMap[symbol]);
  }
}

function updateVolContainer(symbol, ticks) {
  const digitsBox = document.getElementById(`digits-${symbol}`);
  const compareBox = document.getElementById(`compare-${symbol}`);
  const lastDigits = ticks.slice(-30);

  digitsBox.innerHTML = lastDigits
    .map((d, i) => {
      let cls = "";
      if (contractType === "evenodd") cls = d % 2 === 0 ? "even" : "odd";
      else if (contractType === "risefall") {
        const prev = lastDigits[i - 1] ?? d;
        cls = d > prev ? "rise" : d < prev ? "fall" : "";
      } else if (contractType === "overunder") {
        if (activeDigitMap[symbol] !== undefined) {
          if (d > activeDigitMap[symbol]) cls = "over";
          else if (d < activeDigitMap[symbol]) cls = "under";
          else cls = "selected-digit";
        } else cls = d >= 5 ? "over" : "under";
      }
      return `<span class="digit ${cls}">${d}</span>`;
    })
    .join("");

  if (contractType === "overunder" && activeDigitMap[symbol] !== undefined) {
    let over = 0,
      under = 0;
    lastDigits.forEach((d) => {
      if (d > activeDigitMap[symbol]) over++;
      if (d < activeDigitMap[symbol]) under++;
    });
    const total = over + under;
    const overPct = total ? ((over / total) * 100).toFixed(1) : 0;
    const underPct = total ? ((under / total) * 100).toFixed(1) : 0;
    compareBox.innerText = `Over ${activeDigitMap[symbol]}: ${overPct}% | Under ${activeDigitMap[symbol]}: ${underPct}%`;
  }

  const freqBox = document.getElementById(`freq-${symbol}`);
  const tickCount = parseInt(document.getElementById("tickCount").value) || 100;
  const recentTicks = ticks.slice(-tickCount);

  if (recentTicks.length < patternLength + 1) {
    freqBox.innerHTML = "Waiting for more ticks...";
    return;
  }

  // --- Best Over & Under N-digit Patterns (styled) ---
  const patternBox = document.getElementById(`patterns-${symbol}`);
  let patterns = {};

  for (let i = 0; i < recentTicks.length - patternLength; i++) {
    let pat = recentTicks.slice(i, i + patternLength).join("");
    if (!patterns[pat])
      patterns[pat] = {
        overWins: 0,
        underWins: 0,
        overDigits: [],
        underDigits: [],
      };

    let nextDigit = recentTicks[i + patternLength];
    if (nextDigit > 4) {
      patterns[pat].overWins++;
      patterns[pat].overDigits.push(nextDigit);
    } else {
      patterns[pat].underWins++;
      patterns[pat].underDigits.push(nextDigit);
    }
  }

  let bestOverPatterns = Object.entries(patterns)
    .sort((a, b) => b[1].overWins - a[1].overWins)
    .slice(0, 3);

  let bestUnderPatterns = Object.entries(patterns)
    .sort((a, b) => b[1].underWins - a[1].underWins)
    .slice(0, 3);

  patternBox.innerHTML =
    `<div class="over-section">
       <b>🔥 Best Over ${patternLength}-Digit Patterns (Top 3):</b><br>` +
    bestOverPatterns
      .map(([pat, stats]) => {
        let losses = stats.underWins;
        let pct =
          stats.overWins + losses > 0
            ? ((stats.overWins / (stats.overWins + losses)) * 100).toFixed(1)
            : 0;
        return `<div class="pattern-card">
                <b>Pattern ${pat}</b><br>
                ✅ Wins: ${
                  stats.overWins
                } | ❌ Losses: ${losses} | 🎯 Win%: ${pct}%<br>
                Winning digits: [${stats.overDigits.join(", ")}]
              </div>`;
      })
      .join("") +
    `</div>
     <div class="under-section">
       <b>❄️ Best Under ${patternLength}-Digit Patterns (Top 3):</b><br>` +
    bestUnderPatterns
      .map(([pat, stats]) => {
        let losses = stats.overWins;
        let pct =
          stats.underWins + losses > 0
            ? ((stats.underWins / (stats.underWins + losses)) * 100).toFixed(1)
            : 0;
        return `<div class="pattern-card">
                <b>Pattern ${pat}</b><br>
                ✅ Wins: ${
                  stats.underWins
                } | ❌ Losses: ${losses} | 🎯 Win%: ${pct}%<br>
                Winning digits: [${stats.underDigits.join(", ")}]
              </div>`;
      })
      .join("") +
    `</div>`;
}

function connectVolatility(symbol) {
  const ws = new WebSocket("wss://ws.binaryws.com/websockets/v3?app_id=1089");
  let ticks = [];
  ws.onopen = () => {
    ws.send(
      JSON.stringify({
        ticks_history: symbol,
        style: "ticks",
        count: tickcount,
        end: "latest",
        subscribe: 1,
      })
    );
  };
  ws.onmessage = (msg) => {
    const data = JSON.parse(msg.data);
    if (data.tick) {
      const tick = parseFloat(data.tick.quote);
      const digit = parseInt(tick.toFixed(2).slice(-1));
      if (!isNaN(digit)) {
        if (ticks.length >= 4000) ticks.shift();
        ticks.push(digit);
        ticksMap[symbol] = ticks;
        updateVolContainer(symbol, ticks);
      }
    }
  };
}

function loadGroup(group) {
  volGrid.innerHTML = "";
  (volatilities[group] || []).forEach((symbol) => {
    createVolContainer(symbol);
    connectVolatility(symbol);
  });
}

function updateAll() {
  Object.entries(ticksMap).forEach(([symbol, ticks]) => {
    updateVolContainer(symbol, ticks);
  });
}

loadGroup(currentGroup);

