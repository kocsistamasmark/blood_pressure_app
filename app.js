document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('bp-form');
    const systolicInput = document.getElementById('systolic');
    const diastolicInput = document.getElementById('diastolic');
    const pulseInput = document.getElementById('pulse');
    const datetimeInput = document.getElementById('datetime');
    const noteInput = document.getElementById('note');
    
    const btnShowList = document.getElementById('btn-show-list');
    const btnBack = document.getElementById('btn-back');
    const mainView = document.getElementById('main-view');
    const listView = document.getElementById('list-view');
    const recordsList = document.getElementById('records-list');

    // Settings & Guide Elements
    const btnSettings = document.getElementById('btn-settings');
    const btnCloseSettings = document.getElementById('btn-close-settings');
    const modalSettings = document.getElementById('modal-settings');
    const sheetUrlInput = document.getElementById('sheet-url');
    const btnSaveSettings = document.getElementById('btn-save-settings');
    const btnTestConnection = document.getElementById('btn-test-connection');
    const settingsMsg = document.getElementById('settings-msg');
    
    const btnOpenGuide = document.getElementById('btn-open-guide');
    const btnCloseGuide = document.getElementById('btn-close-guide');
    const modalGuide = document.getElementById('modal-guide');
    const btnCopyCode = document.getElementById('btn-copy-code');
    const scriptCodeText = document.getElementById('script-code-text');

    const syncBadge = document.getElementById('sync-badge');
    const syncStatusText = document.getElementById('sync-status-text');
    const btnSyncNow = document.getElementById('btn-sync-now');

    const STORAGE_KEY = 'bloodPressureRecords';
    const URL_STORAGE_KEY = 'googleSheetUrl';

    function getSheetUrl() {
        return localStorage.getItem(URL_STORAGE_KEY) || '';
    }

    function setSheetUrl(url) {
        localStorage.setItem(URL_STORAGE_KEY, url.trim());
        updateSyncBadgeStatus();
    }

    function setCurrentTime() {
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        datetimeInput.value = now.toISOString().slice(0, 16);
    }

    // Set time on load
    setCurrentTime();

    // Get records from LocalStorage
    function getRecords() {
        const data = localStorage.getItem(STORAGE_KEY);
        return data ? JSON.parse(data) : [];
    }

    // Save records to LocalStorage
    function saveRecords(records) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    }

    // Update Sync Status Badge
    function updateSyncBadgeStatus(statusState = null) {
        const url = getSheetUrl();
        if (!url) {
            syncBadge.className = 'sync-badge badge-offline';
            syncStatusText.textContent = 'Helyi mentés (Nincs táblázat)';
            return;
        }

        if (statusState === 'syncing') {
            syncBadge.className = 'sync-badge badge-syncing';
            syncStatusText.textContent = 'Szinkronizálás...';
        } else if (statusState === 'error') {
            syncBadge.className = 'sync-badge badge-offline';
            syncStatusText.textContent = 'Kapcsolódási hiba';
        } else {
            syncBadge.className = 'sync-badge badge-connected';
            syncStatusText.textContent = 'Google Táblázat csatlakoztatva';
        }
    }

    // Format Date to readable string
    function formatDate(dateStr) {
        const date = new Date(dateStr);
        return date.toLocaleString('hu-HU', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    // Send single record to Google Sheet
    async function sendRecordToSheet(record) {
        const url = getSheetUrl();
        if (!url) return;

        updateSyncBadgeStatus('syncing');
        try {
            await fetch(url, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'text/plain' },
                body: JSON.stringify({ action: 'add', record: record })
            });
            updateSyncBadgeStatus();
        } catch (err) {
            console.error('Sheet send error:', err);
            updateSyncBadgeStatus('error');
        }
    }

    // Delete record from Google Sheet
    async function deleteRecordFromSheet(recordId) {
        const url = getSheetUrl();
        if (!url) return;

        updateSyncBadgeStatus('syncing');
        try {
            await fetch(url, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'text/plain' },
                body: JSON.stringify({ action: 'delete', id: recordId })
            });
            updateSyncBadgeStatus();
        } catch (err) {
            console.error('Sheet delete error:', err);
            updateSyncBadgeStatus('error');
        }
    }

    // Full Sync (Upload local, download missing remote)
    async function fullSyncWithSheet() {
        const url = getSheetUrl();
        if (!url) {
            alert('Adj meg egy Google Web App URL-t a beállításokban!');
            return;
        }

        updateSyncBadgeStatus('syncing');

        try {
            const localRecords = getRecords();

            // First send local records to sheet
            await fetch(url, {
                method: 'POST',
                mode: 'no-cors',
                headers: { 'Content-Type': 'text/plain' },
                body: JSON.stringify({ action: 'sync_all', records: localRecords })
            });

            // Fetch from sheet via doGet
            const res = await fetch(url);
            if (res.ok) {
                const data = await res.json();
                if (data.status === 'success' && Array.isArray(data.records)) {
                    // Merge remote and local records by ID
                    const recordMap = new Map();
                    localRecords.forEach(r => recordMap.set(r.id.toString(), r));
                    data.records.forEach(r => {
                        if (r.id) {
                            recordMap.set(r.id.toString(), {
                                id: r.id.toString(),
                                datetime: r.datetime,
                                systolic: r.systolic,
                                diastolic: r.diastolic,
                                pulse: r.pulse,
                                note: r.note || ''
                            });
                        }
                    });

                    const merged = Array.from(recordMap.values());
                    merged.sort((a, b) => new Date(b.datetime) - new Date(a.datetime));
                    saveRecords(merged);
                    renderList();
                }
            }

            updateSyncBadgeStatus();
            alert('Szinkronizálás sikeres!');
        } catch (err) {
            console.error('Full sync error:', err);
            updateSyncBadgeStatus('error');
            alert('A szinkronizálás nem sikerült. Ellenőrizd a kapcsolatot és a beállított URL-t.');
        }
    }

    // Handle form submit
    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const sys = systolicInput.value;
        const dia = diastolicInput.value;
        const pulse = pulseInput.value;
        let dt = datetimeInput.value;
        const note = noteInput.value;

        if (!dt) {
            const now = new Date();
            dt = now.toISOString();
        } else {
            dt = new Date(dt).toISOString();
        }

        const newRecord = {
            id: Date.now().toString(),
            systolic: sys,
            diastolic: dia,
            pulse: pulse,
            datetime: dt,
            note: note
        };

        const records = getRecords();
        records.push(newRecord);
        records.sort((a, b) => new Date(b.datetime) - new Date(a.datetime));
        saveRecords(records);

        // Reset form
        form.reset();
        setCurrentTime();
        
        // Save online async
        sendRecordToSheet(newRecord);

        alert('Mérés sikeresen mentve!');
    });

    // Render list
    function renderList() {
        recordsList.innerHTML = '';
        const records = getRecords();

        if (records.length === 0) {
            recordsList.innerHTML = '<p style="text-align:center; font-size: 1.2rem; padding: 20px;">Még nincsenek elmentett mérések.</p>';
            return;
        }

        records.forEach(record => {
            const card = document.createElement('div');
            card.className = 'record-card';
            
            let noteHTML = '';
            if (record.note && record.note.trim() !== '') {
                noteHTML = `<div class="record-note">${record.note}</div>`;
            }

            card.innerHTML = `
                <div class="record-date">${formatDate(record.datetime)}</div>
                <div class="record-values">
                    <div class="value-box">
                        <div class="value-label">Sys</div>
                        <div class="value-number">${record.systolic}</div>
                    </div>
                    <div class="value-box">
                        <div class="value-label">Dia</div>
                        <div class="value-number">${record.diastolic}</div>
                    </div>
                    <div class="value-box">
                        <div class="value-label">Pulzus</div>
                        <div class="value-number">${record.pulse}</div>
                    </div>
                </div>
                ${noteHTML}
                <button class="btn btn-delete" data-id="${record.id}">Törlés</button>
            `;
            recordsList.appendChild(card);
        });

        // Add delete events
        const deleteButtons = recordsList.querySelectorAll('.btn-delete');
        deleteButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = e.target.getAttribute('data-id');
                if (confirm('Biztosan törölni szeretnéd ezt a mérést?')) {
                    let records = getRecords();
                    records = records.filter(r => r.id !== id);
                    saveRecords(records);
                    renderList();
                    deleteRecordFromSheet(id);
                }
            });
        });
    }

    // Modal Control & Settings Handlers
    function showModal(modal) { modal.classList.remove('hidden'); }
    function hideModal(modal) { modal.classList.add('hidden'); }

    btnSettings.addEventListener('click', () => {
        sheetUrlInput.value = getSheetUrl();
        settingsMsg.className = 'settings-msg hidden';
        showModal(modalSettings);
    });

    syncBadge.addEventListener('click', () => {
        sheetUrlInput.value = getSheetUrl();
        settingsMsg.className = 'settings-msg hidden';
        showModal(modalSettings);
    });

    btnCloseSettings.addEventListener('click', () => hideModal(modalSettings));

    btnSaveSettings.addEventListener('click', () => {
        const url = sheetUrlInput.value.trim();
        setSheetUrl(url);
        settingsMsg.textContent = 'Beállítások elmentve!';
        settingsMsg.className = 'settings-msg success';
        if (url) {
            fullSyncWithSheet();
        }
    });

    btnTestConnection.addEventListener('click', async () => {
        const url = sheetUrlInput.value.trim();
        if (!url) {
            settingsMsg.textContent = 'Kérlek adj meg egy URL-t!';
            settingsMsg.className = 'settings-msg error';
            return;
        }

        settingsMsg.textContent = 'Tesztelés...';
        settingsMsg.className = 'settings-msg';

        try {
            const res = await fetch(url);
            const data = await res.json();
            if (data.status === 'success') {
                settingsMsg.textContent = '✅ Sikeres kapcsolat a Google Táblázattal!';
                settingsMsg.className = 'settings-msg success';
            } else {
                settingsMsg.textContent = '⚠️ Nem sikerült a kapcsolódás: ' + (data.message || 'Ismeretlen hiba');
                settingsMsg.className = 'settings-msg error';
            }
        } catch (err) {
            settingsMsg.textContent = '❌ Kapcsolódási hiba! Ellenőrizd a közreadási beállításokat.';
            settingsMsg.className = 'settings-msg error';
        }
    });

    btnOpenGuide.addEventListener('click', () => {
        hideModal(modalSettings);
        showModal(modalGuide);
    });

    btnCloseGuide.addEventListener('click', () => hideModal(modalGuide));

    btnCopyCode.addEventListener('click', () => {
        const code = scriptCodeText.textContent;
        navigator.clipboard.writeText(code).then(() => {
            btnCopyCode.textContent = '✅ Másolva!';
            setTimeout(() => { btnCopyCode.textContent = '📋 Kód Másolása'; }, 2000);
        }).catch(err => {
            alert('A másolás nem sikerült, próbáld meg manuálisan!');
        });
    });

    btnSyncNow.addEventListener('click', () => fullSyncWithSheet());

    // Close modal on click outside
    [modalSettings, modalGuide].forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) hideModal(modal);
        });
    });

    // Navigation
    btnShowList.addEventListener('click', () => {
        mainView.classList.add('hidden');
        listView.classList.remove('hidden');
        renderList();
    });

    btnBack.addEventListener('click', () => {
        listView.classList.add('hidden');
        mainView.classList.remove('hidden');
    });

    // Init sync status
    updateSyncBadgeStatus();
    if (getSheetUrl()) {
        fullSyncWithSheet();
    }
});

