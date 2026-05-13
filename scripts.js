const PAGE = document.body.className;
const API  = 'api.php';

// KONAMI CODE
if (PAGE === 'page-frontpage') {
    const KONAMI = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
    let konamiProgress = 0;
    document.addEventListener('keydown', (e) => {
        if (e.key === KONAMI[konamiProgress]) {
            konamiProgress++;
            if (konamiProgress === KONAMI.length) {
                konamiProgress = 0;
                window.location.href = 'https://store.steampowered.com/app/2731330/TROLEU/';
            }
        } else {
            konamiProgress = (e.key === KONAMI[0]) ? 1 : 0;
        }
    });
}

// FORUM
if (PAGE === 'page-forum') {
    let username      = localStorage.getItem('omc_username') || 'Anonymous';
    let activeConvoId = null;

    const EMOJI_ROWS = [
        ['emojis currently busted','check later'],
        [''],
        ['']
    ];

    // TIMESTAMP FORMAT
    function formatTimestamp(ts) {
        if (!ts) return '';
        const d = new Date(ts);
        return d.toLocaleDateString(undefined, { month:'short', day:'numeric', year:'numeric' })
             + ' at '
             + d.toLocaleTimeString(undefined, { hour:'2-digit', minute:'2-digit' });
    }

    // USERNAME
    window.changeUsername = function () {
        const newName = prompt('Enter your new username:', username);
        if (newName && newName.trim()) {
            username = newName.trim();
            localStorage.setItem('omc_username', username);
            document.getElementById('user-display').innerText = username;
        }
    };

    // LOAD CONVOS
    async function loadConvos() {
        const res  = await fetch(`${API}?module=forum&action=convos`);
        const data = await res.json();
        if (data.ok) renderConvos(data.convos);
    }

    // RENDER CONVOS
    function renderConvos(convos) {
        const container = document.getElementById('convo-container');
        container.innerHTML = '';
        convos.slice().reverse().forEach(c => {
            const tsStr = c.ts ? `<br><small style="color:#999;font-size:11px;">${formatTimestamp(c.ts)}</small>` : '';
            container.innerHTML += `
                <div class="convo-card" onclick="openConvo(${c.id}, '${c.title.replace(/'/g, "\\'")}')">
                    <h4>${c.title}</h4>
                    <small>Started by: <b>${c.author}</b></small>${tsStr}
                </div>`;
        });
    }

    // CREATE CONVO
    window.createNewConvo = async function () {
        const title = prompt("What's the topic?");
        if (!title || !title.trim()) return;
        const res  = await fetch(`${API}?module=forum&action=new_convo`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: title.trim(), author: username })
        });
        const data = await res.json();
        if (data.ok) loadConvos();
    };

    // OPEN CONVO
    window.openConvo = async function (id, title) {
        activeConvoId = id;
        document.getElementById('list-view').style.display = 'none';
        document.getElementById('comment-view').style.display = 'block';
        document.getElementById('view-title').innerText = title;
        await loadComments();
    };

    // SHOW LIST
    window.showList = function () {
        activeConvoId = null;
        document.querySelectorAll('.emoji-picker').forEach(p => p.remove());
        document.getElementById('list-view').style.display = 'block';
        document.getElementById('comment-view').style.display = 'none';
    };

    // LOAD COMMENTS
    async function loadComments() {
        const res  = await fetch(`${API}?module=forum&action=comments&convoId=${activeConvoId}`);
        const data = await res.json();
        if (data.ok) renderComments(data.comments);
    }

    // RENDER REACTIONS
    function renderReactions(comment) {
        if (!comment.reactions || !Object.keys(comment.reactions).length) return '';
        return Object.entries(comment.reactions)
            .map(([emoji, count]) =>
                `<span class="reaction-badge" onclick="addReaction(${comment.id}, '${emoji}')" title="React">${emoji} ${count}</span>`
            ).join('');
    }

    // RENDER COMMENTS
    function renderComments(comments) {
        const container = document.getElementById('comment-container');
        container.innerHTML = '';
        comments.forEach(com => {
            container.innerHTML += `
                <div class="comment" id="comment-${com.id}">
                    <div class="comment-header">
                        <b>${com.author}</b>
                        <span class="comment-ts">${formatTimestamp(com.ts)}</span>
                    </div>
                    <p>${com.text}</p>
                    <div class="comment-footer">
                        <div class="reactions-bar">${renderReactions(com)}</div>
                        <div class="reaction-add-wrap">
                            <button class="reaction-add-btn" onclick="toggleEmojiPicker(${com.id}, this)">+ React</button>
                        </div>
                    </div>
                </div>`;
        });
    }

    // POST COMMENT
    window.postComment = async function () {
        const text = document.getElementById('new-comment-text').value.trim();
        if (!text || !activeConvoId) return;
        const res  = await fetch(`${API}?module=forum&action=new_comment`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ convoId: activeConvoId, author: username, text })
        });
        const data = await res.json();
        if (data.ok) {
            document.getElementById('new-comment-text').value = '';
            await loadComments();
        }
    };

    // ADD REACTION
    window.addReaction = async function (commentId, emoji) {
        document.querySelectorAll('.emoji-picker').forEach(p => p.remove());
        await fetch(`${API}?module=forum&action=react`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ commentId, emoji })
        });
        await loadComments();
    };

    // EMOJI PICKER
    window.toggleEmojiPicker = function (commentId, btnEl) {
        document.querySelectorAll('.emoji-picker').forEach(p => p.remove());
        const picker = document.createElement('div');
        picker.className = 'emoji-picker';
        picker.innerHTML = EMOJI_ROWS.map(row =>
            `<div class="emoji-row">${row.map(e =>
                `<span class="emoji-opt" onclick="addReaction(${commentId}, '${e}')">${e}</span>`
            ).join('')}</div>`
        ).join('');
        btnEl.parentElement.style.position = 'relative';
        btnEl.parentElement.appendChild(picker);
        setTimeout(() => {
            document.addEventListener('click', function closePicker(ev) {
                if (!picker.contains(ev.target) && ev.target !== btnEl) {
                    picker.remove();
                    document.removeEventListener('click', closePicker);
                }
            });
        }, 0);
    };

    // STATS SIDEBAR
    async function updateStats() {
        const res    = await fetch(`${API}?module=forum&action=convos`);
        const data   = await res.json();
        const convos = data.convos || [];
        const allAuthors  = convos.map(c => c.author);
        const uniqueUsers = [...new Set(allAuthors)];
        document.getElementById('stat-count').innerText = uniqueUsers.length || 1;
        if (convos.length > 0) {
            const counts = {};
            convos.forEach(c => counts[c.author] = (counts[c.author] || 0) + 1);
            const topUser = Object.keys(counts).reduce((a, b) => counts[a] > counts[b] ? a : b);
            document.getElementById('stat-active').innerText = topUser;
        }
    }

    // INIT
    document.getElementById('user-display').innerText = username;
    loadConvos();
    updateStats();
}

// CLICKER GAME
if (PAGE === 'page-clicker') {
    let score        = 0;
    let totalClicks  = 0;
    let cps          = 0;
    let multiplier   = 1;
    let personalBest = 0;
    let username     = localStorage.getItem('omc_username') || 'Anonymous';
    let autoInterval = null;
    let saveTimeout  = null;

    const upgrades = [
        { id: 'cursor',      name: 'Extra Cursor',     desc: '+1 click/sec',    baseCost: 15,   bought: 0, effect: () => { cps += 1; } },
        { id: 'grandma',     name: 'Turbo Grandma',    desc: '+5 clicks/sec',   baseCost: 100,  bought: 0, effect: () => { cps += 5; } },
        { id: 'multiplier',  name: 'Click Multiplier', desc: 'x2 per click',    baseCost: 250,  bought: 0, effect: () => { multiplier *= 2; } },
        { id: 'autoclicker', name: 'Auto-Clicker',     desc: '+20 clicks/sec',  baseCost: 500,  bought: 0, effect: () => { cps += 20; } },
        { id: 'turbo',       name: 'Turbo Mode',       desc: '+100 clicks/sec', baseCost: 2000, bought: 0, effect: () => { cps += 100; } },
        { id: 'megamulti',   name: 'Mega Multiplier',  desc: 'x5 per click',    baseCost: 5000, bought: 0, effect: () => { multiplier *= 5; } },
    ];

    // UPGRADE COST
    function upgradeCost(upg) {
        return Math.floor(upg.baseCost * Math.pow(1.5, upg.bought));
    }

    const scoreEl     = document.getElementById('score');
    const cpsEl       = document.getElementById('cps-display');
    const bestEl      = document.getElementById('personal-best');
    const totalEl     = document.getElementById('stat-total');
    const autoEl      = document.getElementById('stat-auto');
    const multiEl     = document.getElementById('stat-multi');
    const nameEl      = document.getElementById('player-name-display');
    const upgradeList = document.getElementById('upgrade-list');
    const clickerImg  = document.getElementById('clicker-img');

    // LOAD SAVE
    async function loadSave() {
        nameEl.textContent = username;
        try {
            const res  = await fetch(`${API}?module=clicker&user=${encodeURIComponent(username)}`);
            const data = await res.json();
            if (data.ok) {
                personalBest = data.data.personalBest || 0;
                const saved  = data.data.upgrades || {};
                upgrades.forEach(upg => {
                    const times = saved[upg.id] || 0;
                    for (let i = 0; i < times; i++) { upg.bought++; upg.effect(); }
                });
                updateDisplay();
                startAutoClicker();
            }
        } catch (e) {
            console.error('Load save error:', e);
        }
    }

    // SAVE TO SERVER
    function scheduleSave() {
        clearTimeout(saveTimeout);
        saveTimeout = setTimeout(saveToServer, 3000);
    }

    async function saveToServer() {
        const upgradeState = {};
        upgrades.forEach(upg => { upgradeState[upg.id] = upg.bought; });
        try {
            await fetch(`${API}?module=clicker&action=save`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ user: username, score, upgrades: upgradeState })
            });
        } catch (e) {
            console.error('Save error:', e);
        }
    }

    // CLICK HANDLER
    clickerImg.addEventListener('click', (e) => {
        const gained = 1 * multiplier;
        score       += gained;
        totalClicks += 1;
        if (score > personalBest) personalBest = score;
        updateDisplay();
        spawnFloater(e, `+${gained}`);
        scheduleSave();
    });

    // AUTO CLICKER
    function startAutoClicker() {
        clearInterval(autoInterval);
        if (cps <= 0) return;
        autoInterval = setInterval(() => {
            score += cps * multiplier;
            if (score > personalBest) personalBest = score;
            updateDisplay();
            scheduleSave();
        }, 1000);
    }

    // BUY UPGRADE
    function buyUpgrade(upg) {
        const cost = upgradeCost(upg);
        if (score < cost) return;
        score -= cost;
        upg.bought++;
        upg.effect();
        updateDisplay();
        startAutoClicker();
        scheduleSave();
    }

    // RENDER UPGRADES
    function renderUpgrades() {
        upgradeList.innerHTML = '';
        upgrades.forEach(upg => {
            const cost      = upgradeCost(upg);
            const canAfford = score >= cost;
            const div       = document.createElement('div');
            div.className   = 'upgrade-card' + (canAfford ? '' : ' upgrade-locked');
            div.innerHTML   = `
                <div class="upgrade-name">${upg.name} <span class="upgrade-count">${upg.bought > 0 ? `(${upg.bought})` : ''}</span></div>
                <div class="upgrade-desc">${upg.desc}</div>
                <div class="upgrade-cost">${cost.toLocaleString()} clicks</div>`;
            if (canAfford) div.addEventListener('click', () => buyUpgrade(upg));
            upgradeList.appendChild(div);
        });
    }

    // UPDATE DISPLAY
    function updateDisplay() {
        scoreEl.textContent = Math.floor(score).toLocaleString();
        cpsEl.textContent   = (cps * multiplier).toLocaleString();
        bestEl.textContent  = Math.floor(personalBest).toLocaleString();
        totalEl.textContent = totalClicks.toLocaleString();
        autoEl.textContent  = upgrades.reduce((sum, u) => sum + u.bought, 0);
        multiEl.textContent = `x${multiplier}`;
        renderUpgrades();
    }

    // CLICK FLOATER
    function spawnFloater(e, text) {
        const floater     = document.createElement('span');
        floater.className = 'click-floater';
        floater.textContent = text;
        const rect        = clickerImg.getBoundingClientRect();
        floater.style.left = (e.clientX - rect.left) + 'px';
        floater.style.top  = (e.clientY - rect.top)  + 'px';
        clickerImg.parentElement.appendChild(floater);
        floater.addEventListener('animationend', () => floater.remove());
    }

    window.addEventListener('beforeunload', saveToServer);

    loadSave();
}
