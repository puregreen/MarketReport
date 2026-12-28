// 1. チャート表示設定
const charts = [
    { id: "tv_dxy", symbol: "CAPITALCOM:DXY", interval: "60" },
    { id: "tv_us500", symbol: "OANDA:SPX500USD", interval: "60" },
    { id: "tv_us30", symbol: "OANDA:US30USD", interval: "60" },
    { id: "tv_ustec", symbol: "OANDA:NAS100USD", interval: "60" },
    { id: "tv_jp225", symbol: "OANDA:JP225YJPY", interval: "60" },
    { id: "tv_xauusd", symbol: "OANDA:XAUUSD", interval: "60" },
    { id: "tv_usoil", symbol: "OANDA:WTICOUSD", interval: "60" },
    { id: "tv_eurusd", symbol: "OANDA:EURUSD", interval: "60" },
    { id: "tv_gbpusd", symbol: "OANDA:GBPUSD", interval: "60" },
    { id: "tv_usdjpy", symbol: "OANDA:USDJPY", interval: "60" },
    { id: "tv_audusd", symbol: "OANDA:AUDUSD", interval: "60" },
    { id: "tv_btcusd", symbol: "BITSTAMP:BTCUSD", interval: "60" }
];

window.onload = function() {
    charts.forEach(chart => {
        if(document.getElementById(chart.id)) {
            new TradingView.widget({
                "autosize": true,
                "symbol": chart.symbol,
                "interval": chart.interval,
                "timezone": "Asia/Tokyo",
                "theme": "light",
                "style": "1",
                "locale": "ja",
                "enable_publishing": false,
                "hide_top_toolbar": true, 
                "hide_legend": true,
                "save_image": false,
                "container_id": chart.id,
                "studies": ["MASimple@tv-basicstudies", "RSI@tv-basicstudies"]
            });
        }
    });
    fetchAndRenderData();
};

// 2. 強弱メーター（レポートの表の「日%」から描く。外部のデータは使わない）
//    表にない通貨は、HTMLの strength-meter-box の data-extra に書いた値を使う
//    例: data-extra="USDCHF:+0.34, USDCAD:+0.11, NZDUSD:-0.44, USDCNH:+0.06, USDKRW:+0.53"
function fetchAndRenderData() {
    const btn = document.getElementById('updateBtn');
    const status = document.getElementById('statusText');
    const container = document.getElementById('api-chart-container');
    if (!status || !container) return; // エラー防止
    if (btn) btn.style.display = 'none'; // レポート発行時点の値なので、取得ボタンは使わない
    container.innerHTML = '';

    const values = { USD: 0 }; // ドルを基準（0%）にする
    const toNumber = text => {
        const m = String(text).replace(/[−–]/g, '-').replace('＋', '+').match(/[+-]?\d+(\.\d+)?/);
        return m ? parseFloat(m[0]) : NaN;
    };
    // USDJPYのようにドルが先のペアは、上がると相手の通貨が弱い＝符号を逆にする
    const addPair = (pair, change) => {
        if (isNaN(change)) return;
        const m = pair.toUpperCase().match(/(USD)(JPY|CHF|CAD|CNH|CNY|KRW)|(EUR|GBP|AUD|NZD|XAU|BTC)(USD)/);
        if (!m) return;
        if (m[1]) values[m[2] === 'CNY' ? 'CNH' : m[2]] = change === 0 ? 0 : -change;
        else values[m[3]] = change;
    };

    // サマリー表の「日%」の列を、見出しの名前で探す
    const table = document.querySelector('.summary-detail-table');
    if (table) {
        const heads = Array.from(table.querySelectorAll('thead th')).map(th => th.textContent.trim());
        const col = heads.findIndex(h => /日[%％]|前日比|騰落率/.test(h));
        table.querySelectorAll('tbody tr').forEach(row => {
            const cells = Array.from(row.querySelectorAll('td'));
            if (cells.length < 3) return;
            const cell = col >= 0 && /[%％]/.test(cells[col] ? cells[col].textContent : '') ? cells[col] : cells.find(c => /^\s*[+\-−]?\d+(\.\d+)?\s*[%％]\s*$/.test(c.textContent));
            if (cell) addPair(cells[0].textContent, toNumber(cell.textContent));
        });
    }

    // 表にない通貨
    const box = document.querySelector('.strength-meter-box');
    const extra = box && box.dataset.extra ? box.dataset.extra : '';
    extra.split(/[,、]/).forEach(part => {
        const [pair, change] = part.split(/[:：]/);
        if (pair && change) addPair(pair, toNumber(change));
    });

    const results = Object.keys(values).map(k => ({ symbol: k, changePercent: values[k] }));
    if (results.length < 2) {
        status.innerHTML = '<span style="color:#e74c3c;">サマリー表の「日%」を読み取れませんでした</span>';
        return;
    }
    const issued = document.getElementById('report-content');
    const m = issued && issued.textContent.match(/発行日[:：]\s*(?:\d+年)?(\d+)月(\d+)日\s*(\d+:\d+)/);
    status.textContent = m ? `前日比（${m[1]}/${m[2]} ${m[3]}現在）` : '前日比（レポート発行時点）';

    results.sort((a, b) => b.changePercent - a.changePercent);
    renderChart(results);
}

function renderChart(data) {
    const container = document.getElementById('api-chart-container');
    const maxAbsChange = Math.max(...data.map(item => Math.abs(item.changePercent)));
    const scaleFactor = maxAbsChange === 0 ? 1 : 100 / maxAbsChange; 

    data.forEach(item => {
        const change = parseFloat(item.changePercent).toFixed(2);
        const isPositive = change > 0;
        const isZero = change == 0.00;
        const barWidth = Math.abs(change) * scaleFactor; 

        const row = document.createElement('div');
        row.className = 'asset-row';
        const nameDiv = document.createElement('div');
        nameDiv.className = 'asset-name';
        nameDiv.textContent = item.symbol;

        const barArea = document.createElement('div');
        barArea.className = 'bar-area';
        const zeroLine = document.createElement('div');
        zeroLine.className = 'zero-line';
        const barLeft = document.createElement('div');
        barLeft.className = 'bar-half bar-left';
        const barRight = document.createElement('div');
        barRight.className = 'bar-half bar-right';
        const fill = document.createElement('div');
        fill.className = 'bar-fill ' + (isPositive ? 'fill-positive' : 'fill-negative');
        
        setTimeout(() => { fill.style.width = `${barWidth}%`; }, 50);
        if (isPositive) barRight.appendChild(fill);
        else if (!isZero) barLeft.appendChild(fill);

        barArea.appendChild(barLeft);
        barArea.appendChild(zeroLine);
        barArea.appendChild(barRight);

        const valueDiv = document.createElement('div');
        valueDiv.className = `asset-value ${isZero ? 'val-zero' : (isPositive ? 'val-pos' : 'val-neg')}`;
        valueDiv.textContent = (isPositive ? '+' : '') + change + '%';

        row.appendChild(nameDiv);
        row.appendChild(barArea);
        row.appendChild(valueDiv);
        container.appendChild(row);
    });
}

// 3. 画像として保存
function saveAsImage() {
    html2canvas(document.getElementById('report-content'), { scale: 2, useCORS: true, backgroundColor: '#ffffff' }).then(canvas => {
        const link = document.createElement('a');
        link.href = canvas.toDataURL('image/png');
        link.download = 'MarketReport.png';
        link.click();
    });
}
