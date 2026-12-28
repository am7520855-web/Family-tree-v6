const STORAGE_KEY = 'shajra_vip_app_v6';
const NODE_W = 224, NODE_H = 280, H_GAP = 46, V_GAP = 114;

let members = [], familyTitle = 'Shajra-e-Nasab Family Tree', selectedId = null;
let zoom = 1, photoFit = 'contain', currentView = 'tree', draftPhoto = '', draftSpouses = [];
let customPos = {}, autoVipLayout = true, dragLocked = false, snapGrid = 24, isPseudoFullscreen = false;

function uid() { return 'm_' + Math.random().toString(36).slice(2, 9) + '_' + Date.now().toString(36); }
function isMemberLiving(m) { return Boolean(m && m.living && !String(m.deathYear || '').trim()); }
function getMember(id) { return members.find(m => m.id === id) || null; }
function getChildren(id) { return members.filter(m => m.fatherId === id || m.motherId === id); }
function getInitials(name) { const p = (name || '?').trim().split(/\s+/); return ((p[0]?.[0] || '') + (p[1]?.[0] || '')).toUpperCase() || '?'; }

function getFullShajraLine(member, maxDepth = 8) {
    if (!member) return '';
    const parts = [member.name], visited = new Set([member.id]);
    let cur = member, depth = 0;
    while (cur && depth < maxDepth) {
        const parent = getMember(cur.fatherId) || getMember(cur.motherId);
        if (!parent || visited.has(parent.id)) break;
        parts.push(cur.gender === 'female' ? 'bint' : 'bin', parent.name);
        visited.add(parent.id); cur = parent; depth++;
    }
    return parts.join(' ');
}

function getSampleData() {
    return [
        { id: 'g1_m', name: 'Nizam Deen', gender: 'male', gen: 1, birthYear: '1925', living: false, deathYear: '1998', city: 'Khanewal', phone: 'Zamindar', notes: '', photo: '', fatherId: '', motherId: '', spouses: [{ id: 'g1_f', status: 'Married' }] },
        { id: 'g1_f', name: 'Qutubdeen Bibi', gender: 'female', gen: 1, birthYear: '1930', living: true, deathYear: '', city: 'Khanewal', phone: '', notes: '', photo: '', fatherId: '', motherId: '', spouses: [{ id: 'g1_m', status: 'Married' }] },
        { id: 'g2_m', name: 'Wali Muhammad', gender: 'male', gen: 2, birthYear: '1952', living: false, deathYear: '2016', city: 'Khanewal', phone: 'Teacher', notes: '', photo: '', fatherId: 'g1_m', motherId: 'g1_f', spouses: [{ id: 'g2_f', status: 'Married' }] },
        { id: 'g2_f', name: 'Shreefan Bibi', gender: 'female', gen: 2, birthYear: '1956', living: false, deathYear: '2021', city: 'Khanewal', phone: '', notes: '', photo: '', fatherId: '', motherId: '', spouses: [{ id: 'g2_m', status: 'Married' }] },
        { id: 'g3_m', name: 'Abdul Jabbar', gender: 'male', gen: 3, birthYear: '1976', living: false, deathYear: '2023', city: 'Multan', phone: 'Trader', notes: '', photo: '', fatherId: 'g2_m', motherId: 'g2_f', spouses: [{ id: 'g3_f', status: 'Married' }] },
        { id: 'g3_f', name: 'Khursheed Bibi', gender: 'female', gen: 3, birthYear: '1980', living: true, deathYear: '', city: 'Multan', phone: '', notes: '', photo: '', fatherId: '', motherId: '', spouses: [{ id: 'g3_m', status: 'Married' }] }
    ];
}

function showToast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(showToast._timer); showToast._timer = setTimeout(() => t.classList.add('hidden'), 3200); }
function saveStorage() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ title: familyTitle, members, customPos, autoVipLayout })); } catch (e) { showToast('Storage full - export JSON!'); } }
function loadStorage() {
    try {
        const d = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
        if (!d || !Array.isArray(d.members) || !d.members.length) throw new Error('empty');
        familyTitle = d.title || 'Shajra-e-Nasab Family Tree'; members = d.members; customPos = d.customPos || {}; autoVipLayout = d.autoVipLayout !== undefined ? Boolean(d.autoVipLayout) : true;
    } catch (e) { members = getSampleData(); customPos = {}; autoVipLayout = true; saveStorage(); }
}

function newBlankTree() { members = [{ id: uid(), name: 'Root Member', gender: 'male', gen: 1, birthYear: '', living: true, deathYear: '', city: '', phone: '', notes: '', photo: '', fatherId: '', motherId: '', spouses: [] }]; selectedId = members[0].id; customPos = {}; saveStorage(); renderAll(); }
function resetSampleTree() { members = getSampleData(); selectedId = members[0].id; customPos = {}; saveStorage(); renderAll(); }
function toggleAutoLayout() { autoVipLayout = !autoVipLayout; saveStorage(); renderAll(); }
function toggleDragLock() { dragLocked = !dragLocked; renderAll(); }
function toggleSnap() { snapGrid = snapGrid ? 0 : 24; renderAll(); }
function resetAutoLayout() { customPos = {}; autoVipLayout = true; saveStorage(); renderAll(); fitTreeToView(); }

function isFullscreenActive() { return Boolean(document.fullscreenElement || document.webkitFullscreenElement || isPseudoFullscreen); }
function syncFullscreenUi() { document.getElementById('appRoot').classList.toggle('pseudo-fullscreen', isPseudoFullscreen); document.getElementById('fsBtn').textContent = isFullscreenActive() ? 'Exit Full Screen' : 'Full Screen'; setTimeout(() => fitTreeToView(), 80); }
async function toggleFullScreen() {
    const el = document.getElementById('appRoot');
    try {
        if (!document.fullscreenElement && !document.webkitFullscreenElement && !isPseudoFullscreen) {
            if (el.requestFullscreen) await el.requestFullscreen(); else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen(); else isPseudoFullscreen = true;
        } else {
            if (document.fullscreenElement && document.exitFullscreen) await document.exitFullscreen(); else if (document.webkitExitFullscreen) await document.webkitExitFullscreen(); isPseudoFullscreen = false;
        }
    } catch (e) { isPseudoFullscreen = !isPseudoFullscreen; }
    syncFullscreenUi();
}
document.addEventListener('fullscreenchange', syncFullscreenUi);
document.addEventListener('webkitfullscreenchange', syncFullscreenUi);
document.addEventListener('keydown', e => { if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return; if (e.key === 'f' || e.key === 'F') { e.preventDefault(); toggleFullScreen(); } if (e.key === 'Escape' && isPseudoFullscreen) { isPseudoFullscreen = false; syncFullscreenUi(); } });

function switchView(v) { currentView = v; document.getElementById('viewport').classList.toggle('hidden', v !== 'tree'); document.getElementById('zoomBar').classList.toggle('hidden', v !== 'tree'); document.getElementById('dirView').classList.toggle('hidden', v !== 'dir'); document.getElementById('statsView').classList.toggle('hidden', v !== 'stats'); document.getElementById('tabTree').classList.toggle('active', v === 'tree'); document.getElementById('tabDir').classList.toggle('active', v === 'dir'); document.getElementById('tabStats').classList.toggle('active', v === 'stats'); renderAll(); }
function togglePhotoFit() { photoFit = photoFit === 'contain' ? 'cover' : 'contain'; document.getElementById('fitBtn').textContent = photoFit === 'contain' ? 'Fit: Full Pic' : 'Fit: Cover'; renderAll(); }
function toggleInspector() { document.getElementById('inspector').classList.toggle('collapsed'); }
function zoomBy(d) { zoom = Math.max(0.2, Math.min(2.2, Number((zoom + d).toFixed(2)))); applyZoom(); }
function applyZoom() { document.getElementById('treeStage').style.transform = `scale(${zoom})`; document.getElementById('zoomLabel').textContent = `${Math.round(zoom * 100)}%`; }

function computeLayout(list) {
    const gens = [...new Set(list.map(m => Number(m.gen) || 1))].sort((a, b) => a - b), byGen = new Map();
    gens.forEach(g => byGen.set(g, [])); list.forEach(m => byGen.get(Number(m.gen) || 1).push(m));
    const ordered = [], pos = {}; let maxRight = 0;
    gens.forEach((g, gIdx) => {
        const group = byGen.get(g).slice().sort((a, b) => ((a.fatherId || '') + '|' + (a.motherId || '')).localeCompare((b.fatherId || '') + '|' + (b.motherId || '')) || a.name.localeCompare(b.name));
        const placed = new Set(), rowList = [];
        group.forEach(m => { if (placed.has(m.id)) return; rowList.push(m); placed.add(m.id); (m.spouses || []).forEach(sp => { const spM = group.find(x => x.id === sp.id); if (spM && !placed.has(spM.id)) { rowList.push(spM); placed.add(spM.id); } }); });
        const y = 36 + gIdx * (NODE_H + V_GAP); let cursorX = 48;
        rowList.forEach(m => {
            let x = cursorX, rowY = y;
            if (!autoVipLayout && customPos[m.id]) { x = Number(customPos[m.id].x) || cursorX; rowY = Number(customPos[m.id].y) || y; }
            else { const fPos = pos[m.fatherId], mPos = pos[m.motherId]; if (fPos && mPos) { const mid = (fPos.cx + mPos.cx) / 2 - NODE_W / 2; if (mid > cursorX) x = mid; } else if (fPos && fPos.x > cursorX) x = fPos.x; }
            pos[m.id] = { x, y: rowY, cx: x + NODE_W / 2, left: x, right: x + NODE_W, bottom: rowY + NODE_H };
            ordered.push(m); cursorX = Math.max(cursorX, x + NODE_W + H_GAP); if (cursorX > maxRight) maxRight = cursorX;
        });
    });
    return { ordered, pos, totalW: Math.max(860, maxRight + 60), totalH: Math.max(560, 60 + gens.length * (NODE_H + V_GAP)), gens };
}

function buildConnectorsSvg(ordered, pos) {
    let html = `<defs><marker id="arrowChild" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#0f172a"/></marker></defs>`;
    const drawn = new Set(), anchors = {};
    ordered.forEach(m => { (m.spouses || []).forEach(sp => {
        const p1 = pos[m.id], p2 = pos[sp.id]; if (!p1 || !p2) return;
        const key = [m.id, sp.id].sort().join('|'); if (drawn.has(key)) return; drawn.add(key);
        const left = p1.x < p2.x ? p1 : p2, right = p1.x < p2.x ? p2 : p1, y1 = left.y + 84, midX = (left.right + right.left) / 2, stemY = left.bottom + 18;
        html += `<line x1="${left.right}" y1="${y1}" x2="${right.left}" y2="${y1}" stroke="#fff" stroke-width="8"/><line x1="${left.right}" y1="${y1}" x2="${right.left}" y2="${y1}" stroke="#b45309" stroke-width="4.2"/><line x1="${midX}" y1="${y1}" x2="${midX}" y2="${stemY}" stroke="#065f46" stroke-width="3.6"/><circle cx="${midX}" cy="${y1}" r="11" fill="#fef3c7" stroke="#b45309" stroke-width="2.6"/><text x="${midX}" y="${y1 + 3.8}" text-anchor="middle" font-size="10" font-weight="900" fill="#78350f">N</text>`;
        anchors[`${m.id}|${sp.id}`] = anchors[`${sp.id}|${m.id}`] = { x: midX, y: stemY };
    }); });
    const groups = {}; ordered.forEach(c => { if (pos[c.id]) { const k = `${c.fatherId || ''}|${c.motherId || ''}`; if (k !== '|') (groups[k] = groups[k] || []).push(c); } });
    Object.entries(groups).forEach(([k, kids]) => {
        const [fId, mId] = k.split('|'), anc = anchors[`${fId}|${mId}`] || anchors[fId] || anchors[mId] || (pos[fId] ? { x: pos[fId].cx, y: pos[fId].bottom } : null);
        if (!anc) return; const kp = kids.map(c => ({ c, p: pos[c.id] })).filter(x => x.p); if (!kp.length) return;
        const barY = Math.max(anc.y + 14, kp[0].p.y - 34);
        html += `<line x1="${anc.x}" y1="${anc.y}" x2="${anc.x}" y2="${barY}" stroke="#0f172a" stroke-width="3.4"/><line x1="${Math.min(anc.x, kp[0].p.cx)}" y1="${barY}" x2="${Math.max(anc.x, kp[kp.length - 1].p.cx)}" y2="${barY}" stroke="#0f172a" stroke-width="3.4"/>`;
        kp.forEach(({ p }) => { html += `<line x1="${p.cx}" y1="${barY}" x2="${p.cx}" y2="${p.y - 4}" stroke="#0f172a" stroke-width="3.4" marker-end="url(#arrowChild)"/>`; });
    });
    return html;
}

function attachCardDrag(el, id) {
    if (dragLocked) return;
    el.addEventListener('pointerdown', e => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        if (e.target.closest('button') || e.target.closest('.node-photo-box')) return;
        const startX = e.clientX, startY = e.clientY, origX = parseFloat(el.style.left) || 0, origY = parseFloat(el.style.top) || 0;
        let moved = false;
        const onMove = ev => {
            const dx = (ev.clientX - startX) / zoom, dy = (ev.clientY - startY) / zoom;
            if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 5) return;
            moved = true; autoVipLayout = false; el.classList.add('dragging');
            let nx = Math.max(12, origX + dx), ny = Math.max(12, origY + dy);
            if (snapGrid) { nx = Math.round(nx / snapGrid) * snapGrid; ny = Math.round(ny / snapGrid) * snapGrid; }
            el.style.left = nx + 'px'; el.style.top = ny + 'px'; customPos[id] = { x: nx, y: ny };
            const { ordered, pos } = computeLayout(members); document.getElementById('treeSvg').innerHTML = buildConnectorsSvg(ordered, pos);
        };
        const onUp = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); el.classList.remove('dragging'); if (moved) { saveStorage(); renderAll(); } };
        window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp);
    });
}

function renderTree() {
    const q = (document.getElementById('searchInput').value || '').trim().toLowerCase(), genVal = document.getElementById('genFilter').value;
    const { ordered, pos, totalW, totalH } = computeLayout(members);
    const stage = document.getElementById('treeStage'), svg = document.getElementById('treeSvg'), nodesEl = document.getElementById('treeNodes');
    stage.style.width = totalW + 'px'; stage.style.height = totalH + 'px'; svg.setAttribute('width', totalW); svg.setAttribute('height', totalH); svg.setAttribute('viewBox', `0 0 ${totalW} ${totalH}`);
    svg.innerHTML = buildConnectorsSvg(ordered, pos);
    nodesEl.innerHTML = ordered.map(m => {
        const p = pos[m.id], alive = isMemberLiving(m), matches = (!q || (m.name + ' ' + getFullShajraLine(m) + ' ' + (m.city || '')).toLowerCase().includes(q)) && (genVal === 'all' || String(m.gen) === genVal);
        const photoHtml = m.photo ? `<img src="${m.photo}" alt="${m.name}">` : `<div class="node-avatar-fallback"><div class="node-initials">${getInitials(m.name)}</div><span style="font-size:10px;font-weight:700;color:var(--slate-600);">${m.gender === 'female' ? 'Female' : 'Male'}</span></div>`;
        return `<div class="tree-node ${m.gender === 'female' ? 'female' : ''} ${m.id === selectedId ? 'selected' : ''} ${!matches ? 'dimmed' : ''}" id="node-${m.id}" style="left:${p.x}px;top:${p.y}px;" onclick="selectMember('${m.id}')">
            <div class="node-photo-box ${photoFit}" onclick="event.stopPropagation();openLightbox('${m.id}')">${photoHtml}<span class="pill-gen">G${m.gen}</span><span class="status-dot ${alive ? 'alive' : 'dead'}"></span></div>
            <div class="node-name">${m.name}</div>
            <div class="node-shajra">${getFullShajraLine(m)}</div>
            <div class="node-meta">${m.birthYear || '?'} - ${alive ? 'Living' : (m.deathYear || 'Dec.')}${m.city ? ' &bull; ' + m.city : ''}</div>
            <div class="node-actions" onclick="event.stopPropagation()">
                <button class="node-act-btn" onclick="quickAddSpouse('${m.id}')">+Spouse</button>
                <button class="node-act-btn" onclick="quickAddChild('${m.id}')">+Child</button>
                <button class="node-act-btn" onclick="quickAddParent('${m.id}')">+Parent</button>
                <button class="node-act-btn" onclick="openMemberModal('${m.id}')">Edit</button>
            </div>
        </div>`;
    }).join('');
    ordered.forEach(m => { const el = document.getElementById('node-' + m.id); if (el) attachCardDrag(el, m.id); });
    applyZoom();
}

function fitTreeToView() { const vp = document.getElementById('viewport'), stage = document.getElementById('treeStage'); zoom = Number(Math.min(1, Math.max(0.2, Math.min((vp.clientWidth - 40) / (parseFloat(stage.style.width) || 900), (vp.clientHeight - 40) / (parseFloat(stage.style.height) || 600)))).toFixed(2)); applyZoom(); vp.scrollLeft = 0; vp.scrollTop = 0; }
function selectMember(id) { selectedId = id; renderTree(); renderInspector(); }

function renderInspector() {
    const body = document.getElementById('inspectorBody'), m = getMember(selectedId) || members[0];
    if (!m) { body.innerHTML = '<div class="info-box">No members yet.</div>'; return; }
    selectedId = m.id; const alive = isMemberLiving(m), father = getMember(m.fatherId), mother = getMember(m.motherId), kids = getChildren(m.id);
    const photoContent = m.photo ? `<img src="${m.photo}" alt="${m.name}">` : `<div class="node-avatar-fallback" style="width:100%;height:100%;"><div class="node-initials" style="width:66px;height:66px;font-size:24px;">${getInitials(m.name)}</div></div>`;
    body.innerHTML = `<div class="insp-photo ${photoFit}" onclick="openLightbox('${m.id}')">${photoContent}</div><div style="font-size:18px;font-weight:900;">${m.name}</div><div class="info-box" style="background:#fffbeb;border-color:#fde68a;"><div class="info-label">Shajra-e-Nasab</div><div class="info-val" style="color:#78350f;">${getFullShajraLine(m)}</div></div><div class="info-grid"><div class="info-box"><div class="info-label">Generation</div><div class="info-val">Gen ${m.gen}</div></div><div class="info-box"><div class="info-label">Status</div><div class="info-val">${alive ? 'Living' : 'Deceased'}</div></div><div class="info-box"><div class="info-label">Years</div><div class="info-val">${m.birthYear || '?'} - ${alive ? 'Living' : (m.deathYear || 'Dec.')}</div></div><div class="info-box"><div class="info-label">City</div><div class="info-val">${m.city || '-'}</div></div></div><div class="info-box"><div class="info-label">Parents</div><div style="margin-top:5px;">${father ? `<span class="link-chip" onclick="selectMember('${father.id}')">Walid: ${father.name}</span>` : ''} ${mother ? `<span class="link-chip" onclick="selectMember('${mother.id}')">Walida: ${mother.name}</span>` : ''}</div></div><div class="info-box"><div class="info-label">Children</div><div style="margin-top:5px;">${kids.map(k => `<span class="link-chip" onclick="selectMember('${k.id}')">${k.name}</span>`).join('') || 'None'}</div></div><div style="display:flex;gap:6px;"><button class="btn btn-primary" style="flex:1;" onclick="openMemberModal('${m.id}')">Edit</button><button class="btn btn-danger" onclick="deleteMember('${m.id}')">Delete</button></div>`;
}

function renderDirectory() {
    const q = (document.getElementById('searchInput').value || '').trim().toLowerCase(), genVal = document.getElementById('genFilter').value;
    const rows = members.filter(m => (!q || (m.name + ' ' + getFullShajraLine(m) + ' ' + (m.city || '')).toLowerCase().includes(q)) && (genVal === 'all' || String(m.gen) === genVal)).sort((a, b) => a.gen - b.gen || a.name.localeCompare(b.name));
    document.getElementById('dirTbody').innerHTML = rows.map(m => `<tr><td>${m.photo ? `<img src="${m.photo}" class="tbl-thumb">` : getInitials(m.name)}</td><td><strong>${m.name}</strong><br><span style="font-size:11px;color:#78350f;">${getFullShajraLine(m)}</span></td><td>Gen ${m.gen}</td><td>${getMember(m.fatherId)?.name || '-'}</td><td>${getMember(m.motherId)?.name || '-'}</td><td>${(m.spouses || []).map(s => getMember(s.id)?.name).filter(Boolean).join(', ') || '-'}</td><td>${isMemberLiving(m) ? 'Living' : 'Deceased'}</td><td><button class="btn btn-soft" onclick="openMemberModal('${m.id}')">Edit</button></td></tr>`).join('');
}

function renderStats() {
    const total = members.length, males = members.filter(m => m.gender === 'male').length, females = total - males, living = members.filter(isMemberLiving).length;
    const gens = [...new Set(members.map(m => m.gen))].sort((a, b) => a - b);
    document.getElementById('statsCards').innerHTML = `<div class="stat-card"><div class="stat-lbl">Total Members</div><div class="stat-num">${total}</div></div><div class="stat-card"><div class="stat-lbl">Generations</div><div class="stat-num">${gens.length}</div></div><div class="stat-card"><div class="stat-lbl">Living</div><div class="stat-num">${living}</div></div><div class="stat-card"><div class="stat-lbl">Males / Females</div><div class="stat-num">${males} / ${females}</div></div>`;
    document.getElementById('genBreakdown').innerHTML = `<h3 style="margin-bottom:10px;color:var(--emerald-900);">Generations</h3>` + gens.map(g => { const c = members.filter(m => m.gen === g).length, p = total ? Math.round((c / total) * 100) : 0; return `<div style="margin-bottom:10px;"><div style="display:flex;justify-content:space-between;font-size:12.5px;font-weight:700;"><span>Gen ${g}</span><span>${c} (${p}%)</span></div><div class="progress-track"><div class="progress-fill" style="width:${p}%;"></div></div></div>`; }).join('');
}

function renderFilters() {
    document.getElementById('autoLayoutBtn').textContent = `Auto VIP Layout: ${autoVipLayout ? 'ON' : 'OFF'}`;
    document.getElementById('dragLockBtn').textContent = `Drag: ${dragLocked ? 'Locked' : 'Unlocked'}`;
    document.getElementById('snapBtn').textContent = `Snap: ${snapGrid ? snapGrid + 'px' : 'OFF'}`;
    const gens = [...new Set(members.map(m => Number(m.gen) || 1))].sort((a, b) => a - b), sel = document.getElementById('genFilter'), prev = sel.value;
    sel.innerHTML = '<option value="all">All Generations</option>' + gens.map(g => `<option value="${g}">Generation ${g}</option>`).join('');
    if ([...sel.options].some(o => o.value === prev)) sel.value = prev;
}
function renderAll() { document.getElementById('headerTitle').textContent = familyTitle; renderFilters(); renderTree(); renderDirectory(); renderStats(); renderInspector(); }

function openMemberModal(editId = null, preset = {}) {
    const m = editId ? getMember(editId) : null;
    document.getElementById('memberModalTitle').textContent = m ? `Edit: ${m.name}` : 'Add Family Member';
    document.getElementById('editMemberId').value = m ? m.id : '';
    document.getElementById('mName').value = m ? m.name : (preset.name || '');
    document.getElementById('mGender').value = m ? m.gender : (preset.gender || 'male');
    document.getElementById('mGen').value = m ? m.gen : (preset.gen || 1);
    document.getElementById('mBirth').value = m ? (m.birthYear || '') : '';
    const alive = m ? isMemberLiving(m) : true; document.getElementById('mLiving').value = alive ? '1' : '0'; document.getElementById('mDeath').value = m ? (m.deathYear || '') : ''; toggleDeathField();
    document.getElementById('mCity').value = m ? (m.city || '') : ''; document.getElementById('mPhone').value = m ? (m.phone || '') : ''; document.getElementById('mNotes').value = m ? (m.notes || '') : '';
    const others = members.filter(x => !m || x.id !== m.id), opts = '<option value="">-- None --</option>' + others.map(x => `<option value="${x.id}">${x.name} (G${x.gen})</option>`).join('');
    document.getElementById('mFather').innerHTML = opts; document.getElementById('mMother').innerHTML = opts;
    document.getElementById('mFather').value = m ? (m.fatherId || '') : (preset.fatherId || ''); document.getElementById('mMother').value = m ? (m.motherId || '') : (preset.motherId || '');
    document.getElementById('newSpouseSelect').innerHTML = '<option value="">-- Select Spouse --</option>' + others.map(x => `<option value="${x.id}">${x.name} (G${x.gen})</option>`).join('');
    draftSpouses = m ? (m.spouses || []).map(s => ({ ...s })) : (preset.spouses ? preset.spouses.map(s => ({ ...s })) : []); renderSpouseRows();
    draftPhoto = m ? (m.photo || '') : ''; updatePhotoPreview(); document.getElementById('memberModal').classList.remove('hidden');
}
function closeMemberModal() { document.getElementById('memberModal').classList.add('hidden'); }
function toggleDeathField() { document.getElementById('deathFieldWrap').style.display = document.getElementById('mLiving').value === '0' ? 'flex' : 'none'; }
function addSpouseRow() { const id = document.getElementById('newSpouseSelect').value, status = document.getElementById('newSpouseStatus').value; if (!id || draftSpouses.some(s => s.id === id)) return; draftSpouses.push({ id, status }); renderSpouseRows(); }
function renderSpouseRows() { const box = document.getElementById('spouseListBox'); box.innerHTML = draftSpouses.length ? draftSpouses.map((s, idx) => `<div style="display:flex;align-items:center;justify-content:space-between;background:var(--slate-50);border:1px solid var(--slate-200);border-radius:8px;padding:6px 10px;font-size:12px;"><span><strong>${getMember(s.id)?.name || s.id}</strong> (${s.status})</span><button type="button" class="btn btn-danger" style="padding:3px 8px;" onclick="draftSpouses.splice(${idx},1);renderSpouseRows();">Remove</button></div>`).join('') : '<span style="font-size:11.5px;color:var(--slate-600);">No spouse linked.</span>'; }
function updatePhotoPreview() { const img = document.getElementById('photoPreview'); if (draftPhoto) { img.src = draftPhoto; img.style.display = 'block'; } else { img.removeAttribute('src'); img.style.display = 'none'; } }
function clearMemberPhoto() { draftPhoto = ''; updatePhotoPreview(); }
function handlePhotoFile(e) { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = ev => { const img = new Image(); img.onload = () => { const max = 640; let w = img.width, h = img.height; if (w > max || h > max) { const k = Math.min(max / w, max / h); w = Math.round(w * k); h = Math.round(h * k); } const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); draftPhoto = c.toDataURL('image/jpeg', 0.85); updatePhotoPreview(); }; img.src = ev.target.result; }; r.readAsDataURL(f); }
function saveMemberFromModal() {
    const name = document.getElementById('mName').value.trim(); if (!name) return showToast('Enter a name.');
    const editId = document.getElementById('editMemberId').value, living = document.getElementById('mLiving').value === '1';
    const rec = { id: editId || uid(), name, gender: document.getElementById('mGender').value, gen: Math.max(1, Number(document.getElementById('mGen').value) || 1), birthYear: document.getElementById('mBirth').value.trim(), living, deathYear: living ? '' : document.getElementById('mDeath').value.trim(), fatherId: document.getElementById('mFather').value, motherId: document.getElementById('mMother').value, city: document.getElementById('mCity').value.trim(), phone: document.getElementById('mPhone').value.trim(), notes: document.getElementById('mNotes').value.trim(), photo: draftPhoto, spouses: draftSpouses.map(s => ({ ...s })) };
    if (editId) { const i = members.findIndex(x => x.id === editId); if (i !== -1) members[i] = rec; } else members.push(rec);
    rec.spouses.forEach(s => { const sp = getMember(s.id); if (sp) { sp.spouses = sp.spouses || []; if (!sp.spouses.some(x => x.id === rec.id)) sp.spouses.push({ id: rec.id, status: s.status }); } });
    selectedId = rec.id; saveStorage(); closeMemberModal(); renderAll(); showToast(`${name} saved.`);
}
function deleteMember(id) { if (members.length <= 1) return; members = members.filter(m => m.id !== id); members.forEach(m => { if (m.fatherId === id) m.fatherId = ''; if (m.motherId === id) m.motherId = ''; m.spouses = (m.spouses || []).filter(s => s.id !== id); }); if (selectedId === id) selectedId = members[0].id; saveStorage(); renderAll(); }
function quickAddSpouse(id) { const m = getMember(id); if (m) openMemberModal(null, { gender: m.gender === 'male' ? 'female' : 'male', gen: m.gen, spouses: [{ id: m.id, status: 'Married' }] }); }
function quickAddChild(id) { const m = getMember(id); if (!m) return; const spId = m.spouses?.[0]?.id || ''; openMemberModal(null, { gen: Number(m.gen) + 1, fatherId: m.gender === 'male' ? m.id : spId, motherId: m.gender === 'female' ? m.id : spId }); }
function quickAddParent(id) { const m = getMember(id); if (m) openMemberModal(null, { gen: Math.max(1, Number(m.gen) - 1) }); }

function openLightbox(id) { const m = getMember(id); if (!m || !m.photo) return; document.getElementById('lightboxImg').src = m.photo; document.getElementById('lightbox').classList.remove('hidden'); }
function closeLightbox() { document.getElementById('lightbox').classList.add('hidden'); }
function exportJSON() { downloadBlob(new Blob([JSON.stringify({ title: familyTitle, members, customPos, autoVipLayout }, null, 2)], { type: 'application/json' }), 'shajra-vip.json'); }
function importJSON(e) { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = ev => { try { const d = JSON.parse(ev.target.result); if (!Array.isArray(d.members) || !d.members.length) throw new Error(); familyTitle = d.title || familyTitle; members = d.members; customPos = d.customPos || {}; autoVipLayout = d.autoVipLayout !== undefined ? Boolean(d.autoVipLayout) : true; saveStorage(); renderAll(); } catch { showToast('Invalid JSON.'); } }; r.readAsText(f); }
function exportCSV() { const lines = ['Name,ShajraLine,Gender,Gen,BirthYear,DeathYear,City']; members.forEach(m => lines.push([m.name, getFullShajraLine(m), m.gender, m.gen, m.birthYear, m.deathYear, m.city].map(v => `"${String(v || '').replace(/"/g, '""')}"`).join(','))); downloadBlob(new Blob([lines.join('\n')], { type: 'text/csv' }), 'shajra.csv'); }
function downloadBlob(blob, filename) { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1500); }

function loadImgAsync(src) { return new Promise(res => { if (!src) return res(null); const img = new Image(), t = setTimeout(() => res(null), 4000); img.onload = () => { clearTimeout(t); res(img); }; img.onerror = () => { clearTimeout(t); res(null); }; img.src = src; }); }
async function buildPhotoCanvas(m) { const cw = 360, ch = 430, c = document.createElement('canvas'); c.width = cw; c.height = ch; const ctx = c.getContext('2d'); ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, cw, ch); if (m.photo) { const img = await loadImgAsync(m.photo); if (img && img.width > 0) { const r = photoFit === 'cover' ? Math.max(cw / img.width, ch / img.height) : Math.min(cw / img.width, ch / img.height); ctx.drawImage(img, (cw - img.width * r) / 2, (ch - img.height * r) / 2, img.width * r, img.height * r); return c; } } ctx.fillStyle = m.gender === 'female' ? '#e11d48' : '#0284c7'; ctx.beginPath(); ctx.arc(cw / 2, ch * 0.44, 68, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = 'bold 44px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(getInitials(m.name), cw / 2, ch * 0.49); return c; }
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function computeUltraPngSpec(reqScale) { const { totalW, totalH } = computeLayout(members), baseW = totalW + 64, baseH = totalH + 170, req = Math.max(1, Number(reqScale) || 50), eff = Math.max(1, Math.min(req, Math.sqrt(160000000 / Math.max(1, baseW * baseH)), 16384 / Math.max(1, baseW), 16384 / Math.max(1, baseH))); return { req, eff, outW: Math.round(baseW * eff), outH: Math.round(baseH * eff), mp: (baseW * eff * baseH * eff) / 1000000, dpi: Math.round(96 * eff), clamped: eff < req - 0.05 }; }
function openPngModal() { document.getElementById('pngProgressWrap').classList.add('hidden'); updatePngInfo(); document.getElementById('pngModal').classList.remove('hidden'); }
function closePngModal() { document.getElementById('pngModal').classList.add('hidden'); }
function updatePngInfo() { const s = computeUltraPngSpec(document.getElementById('ultraScale').value); document.getElementById('pngInfo').innerHTML = `<strong>Requested:</strong> ${s.req}x &bull; <strong>Safe:</strong> ${s.eff.toFixed(1)}x (${s.outW}&times;${s.outH}px, ~${s.mp.toFixed(1)} MP, ~${s.dpi} DPI)${s.clamped ? '<br><span style="color:#b45309;">Auto-clamped to safe pixel budget.</span>' : ''}`; }
function setPngProgress(p, t) { const w = document.getElementById('pngProgressWrap'); w.classList.remove('hidden'); document.getElementById('pngProgressBar').style.width = `${p}%`; document.getElementById('pngProgressPct').textContent = `${Math.round(p)}%`; if (t) document.getElementById('pngProgressText').textContent = t; }
async function renderTreeCanvas(title, photoMap, scale = 2, opts = {}) {
    const { ordered, pos, totalW, totalH } = computeLayout(members), padX = 32, bannerH = opts.includeHeader !== false ? 96 : 24, cw = totalW + padX * 2, ch = totalH + bannerH + 36;
    const c = document.createElement('canvas'); c.width = Math.round(cw * scale); c.height = Math.round(ch * scale); const ctx = c.getContext('2d'); ctx.scale(scale, scale);
    ctx.fillStyle = opts.bg === 'white' ? '#ffffff' : (opts.bg === 'emerald' ? '#022c22' : '#f8fafc'); ctx.fillRect(0, 0, cw, ch);
    if (opts.includeHeader !== false) { ctx.fillStyle = '#064e3b'; roundRect(ctx, padX, 14, cw - padX * 2, 64, 14); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = 'bold 22px sans-serif'; ctx.fillText(title.toUpperCase(), padX + 18, 44); ctx.fillStyle = '#fde68a'; ctx.font = 'bold 12px sans-serif'; ctx.fillText(`${members.length} Members | bin / bint Lineage`, padX + 18, 65); }
    const ox = padX, oy = bannerH;
    for (const m of ordered) {
        const p = pos[m.id], x = p.x + ox, y = p.y + oy, alive = isMemberLiving(m);
        ctx.fillStyle = '#fff'; ctx.strokeStyle = m.gender === 'female' ? '#e11d48' : '#0284c7'; ctx.lineWidth = 3; roundRect(ctx, x, y, NODE_W, NODE_H, 16); ctx.fill(); ctx.stroke();
        const pc = photoMap.get(m.id); if (pc) { ctx.save(); roundRect(ctx, x + 8, y + 8, NODE_W - 16, 112, 11); ctx.clip(); ctx.drawImage(pc, x + 8, y + 8, NODE_W - 16, 112); ctx.restore(); }
        ctx.fillStyle = '#0f172a'; ctx.font = 'bold 12.5px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(m.name.slice(0, 28), x + NODE_W / 2, y + 146);
        ctx.fillStyle = '#fffbeb'; roundRect(ctx, x + 8, y + 156, NODE_W - 16, 62, 8); ctx.fill();
        ctx.fillStyle = '#78350f'; ctx.font = 'bold 9.5px sans-serif'; const sh = getFullShajraLine(m); ctx.fillText(sh.slice(0, 34), x + NODE_W / 2, y + 178); if (sh.length > 34) ctx.fillText(sh.slice(34, 68), x + NODE_W / 2, y + 196);
        ctx.fillStyle = '#475569'; ctx.font = '10.5px sans-serif'; ctx.fillText(`${m.birthYear || '?'} - ${alive ? 'Living' : (m.deathYear || 'Dec.')}`, x + NODE_W / 2, y + 242); ctx.textAlign = 'left';
    }
    if (opts.includeSeal !== false) { ctx.fillStyle = 'rgba(6,78,59,0.85)'; ctx.font = 'bold 12px sans-serif'; ctx.fillText('SHAJRA-E-NASAB VIP ARCHIVE', padX + 8, ch - 12); }
    return c;
}
async function exportUltraPNG() {
    const btn = document.getElementById('pngDownloadBtn'); btn.disabled = true; setPngProgress(15, 'Preparing...');
    try {
        const s = computeUltraPngSpec(document.getElementById('ultraScale').value), photoMap = new Map();
        for (const m of members) photoMap.set(m.id, await buildPhotoCanvas(m));
        setPngProgress(60, 'Rendering...');
        const c = await renderTreeCanvas(familyTitle, photoMap, s.eff, { bg: document.getElementById('ultraBg').value, includeHeader: document.getElementById('ultraHeader').checked, includeSeal: document.getElementById('ultraSeal').checked });
        c.toBlob(b => { if (!b) { showToast('PNG failed.'); btn.disabled = false; return; } downloadBlob(b, `shajra-${s.req}xHD.png`); setPngProgress(100, 'Done!'); closePngModal(); btn.disabled = false; }, 'image/png');
    } catch { showToast('PNG failed.'); btn.disabled = false; }
}
function openPdfModal() { document.getElementById('pdfTitle').value = familyTitle; document.getElementById('pdfProgressWrap').classList.add('hidden'); updatePdfInfo(); document.getElementById('pdfModal').classList.remove('hidden'); }
function closePdfModal() { document.getElementById('pdfModal').classList.add('hidden'); }
function updatePdfInfo() { const { totalW, totalH } = computeLayout(members); document.getElementById('pdfInfo').innerHTML = `<strong>Members:</strong> ${members.length} &bull; <strong>Bounds:</strong> ${totalW}&times;${totalH}px`; }
function setPdfProgress(p, t) { const w = document.getElementById('pdfProgressWrap'); w.classList.remove('hidden'); document.getElementById('pdfProgressBar').style.width = `${p}%`; document.getElementById('pdfProgressPct').textContent = `${Math.round(p)}%`; if (t) document.getElementById('pdfProgressText').textContent = t; }
function pdfSafe(s) { return String(s || '').replace(/[^\x20-\x7E]/g, '-').replace(/[()\\]/g, c => '\\' + c); }
function buildPdfBlob(pages) {
    const enc = new TextEncoder(), parts = [], offsets = [0]; let pos = 0;
    const pushStr = s => { const b = enc.encode(s); parts.push(b); pos += b.length; }, pushBytes = b => { parts.push(b); pos += b.length; };
    pushStr('%PDF-1.4\n'); let objNum = 1, catalogId = objNum++, pagesId = objNum++;
    const pageObjs = pages.map(pg => ({ pg, imgId: objNum++, contentId: objNum++, pageId: objNum++ })), fontId = objNum++;
    offsets[catalogId] = pos; pushStr(`${catalogId} 0 obj\n<< /Type /Catalog /Pages ${pagesId} 0 R >>\nendobj\n`);
    offsets[pagesId] = pos; pushStr(`${pagesId} 0 obj\n<< /Type /Pages /Kids [${pageObjs.map(o => o.pageId + ' 0 R').join(' ')}] /Count ${pageObjs.length} >>\nendobj\n`);
    for (const o of pageObjs) {
        const { pg, imgId, contentId, pageId } = o;
        offsets[imgId] = pos; pushStr(`${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pg.imgW} /Height ${pg.imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.jpegBytes.length} >>\nstream\n`); pushBytes(pg.jpegBytes); pushStr(`\nendstream\nendobj\n`);
        const r = Math.min((pg.widthPt - 40) / pg.imgW, (pg.heightPt - 60) / pg.imgH), wPt = (pg.imgW * r).toFixed(2), hPt = (pg.imgH * r).toFixed(2);
        const sb = enc.encode(`BT /F1 9.5 Tf 20 ${pg.heightPt - 15} Td (${pdfSafe(pg.title)}) Tj ET\nq ${wPt} 0 0 ${hPt} 20 20 cm /Im0 Do Q\n`);
        offsets[contentId] = pos; pushStr(`${contentId} 0 obj\n<< /Length ${sb.length} >>\nstream\n`); pushBytes(sb); pushStr(`endstream\nendobj\n`);
        offsets[pageId] = pos; pushStr(`${pageId} 0 obj\n<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pg.widthPt.toFixed(2)} ${pg.heightPt.toFixed(2)}] /Resources << /Font << /F1 ${fontId} 0 R >> /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`);
    }
    offsets[fontId] = pos; pushStr(`${fontId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`);
    const xref = pos; pushStr(`xref\n0 ${objNum}\n0000000000 65535 f \n`); for (let i = 1; i < objNum; i++) pushStr(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
    pushStr(`trailer\n<< /Size ${objNum} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF`);
    const out = new Uint8Array(parts.reduce((s, b) => s + b.length, 0)); let p = 0; for (const b of parts) { out.set(b, p); p += b.length; } return new Blob([out], { type: 'application/pdf' });
}
async function exportNativePDF() {
    const btn = document.getElementById('pdfDownloadBtn'); btn.disabled = true; setPdfProgress(20, 'Rendering...');
    try {
        const title = document.getElementById('pdfTitle').value.trim() || familyTitle, photoMap = new Map();
        for (const m of members) photoMap.set(m.id, await buildPhotoCanvas(m));
        const c = await renderTreeCanvas(title, photoMap, 2, { bg: 'ivory', includeHeader: true, includeSeal: true });
        const b64 = c.toDataURL('image/jpeg', 0.92).split(',')[1], bin = atob(b64), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        downloadBlob(buildPdfBlob([{ widthPt: 1191, heightPt: 842, imgW: c.width, imgH: c.height, jpegBytes: bytes, title }]), 'shajra-vip.pdf');
        setPdfProgress(100, 'Done!'); closePdfModal();
    } catch { showToast('PDF failed.'); } finally { btn.disabled = false; }
}

(function init() {
    const vp = document.getElementById('viewport'); let d = false, sx = 0, sy = 0, sl = 0, st = 0;
    vp.addEventListener('mousedown', e => { if (e.target.closest('.tree-node') || e.target.closest('.zoom-bar')) return; d = true; vp.classList.add('panning'); sx = e.clientX; sy = e.clientY; sl = vp.scrollLeft; st = vp.scrollTop; });
    window.addEventListener('mousemove', e => { if (!d) return; vp.scrollLeft = sl - (e.clientX - sx); vp.scrollTop = st - (e.clientY - sy); });
    window.addEventListener('mouseup', () => { d = false; vp.classList.remove('panning'); });
    const dz = document.getElementById('photoDropzone');
    ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => e.preventDefault()));
    dz.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer?.files?.[0]; if (f) handlePhotoFile({ target: { files: [f] } }); });
    window.addEventListener('resize', () => { if (currentView === 'tree') fitTreeToView(); });
})();
window.onload = () => { loadStorage(); renderAll(); fitTreeToView(); };