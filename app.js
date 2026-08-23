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

    function setCurrentTime() {
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        datetimeInput.value = now.toISOString().slice(0, 16);
    }

    // Set time on load
    setCurrentTime();

    const STORAGE_KEY = 'bloodPressureRecords';

    // Get records from LocalStorage
    function getRecords() {
        const data = localStorage.getItem(STORAGE_KEY);
        return data ? JSON.parse(data) : [];
    }

    // Save records to LocalStorage
    function saveRecords(records) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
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

    // Handle form submit
    form.addEventListener('submit', (e) => {
        e.preventDefault();

        const sys = systolicInput.value;
        const dia = diastolicInput.value;
        const pulse = pulseInput.value;
        let dt = datetimeInput.value;
        const note = noteInput.value;

        // Auto-fill current date if empty
        if (!dt) {
            const now = new Date();
            // Format to YYYY-MM-DDTHH:mm to fit datetime-local format logic if needed
            // But we can just use ISO string for storage
            dt = now.toISOString();
        } else {
            // Keep the provided local time as ISO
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
        // Sort descending by date
        records.sort((a, b) => new Date(b.datetime) - new Date(a.datetime));
        saveRecords(records);

        // Reset form
        form.reset();
        setCurrentTime();
        
        // Show success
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
                }
            });
        });
    }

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
});
