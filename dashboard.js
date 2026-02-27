// ===== Dashboard Initialization =====
document.addEventListener('DOMContentLoaded', () => {
    console.log('✅ Dashboard initialized');

    const waitForDb = setInterval(() => {
        if (typeof dbReady !== 'undefined' && dbReady && db && typeof currentUser !== 'undefined') {
            clearInterval(waitForDb);
            console.log('📦 Database ready, checking auth...');
            console.log('Current user:', currentUser);

            if (currentUser && currentUser.name) {
                console.log(`👤 Logged in as: ${currentUser.name}`);
                initializeDashboard();
            } else {
                console.warn('⚠️ No current user found. Redirecting to login...');
                window.location.href = 'login.html';
            }
        }
    }, 50);

    // Safety timeout after 10 seconds
    setTimeout(() => {
        clearInterval(waitForDb);
        if (!currentUser || !currentUser.name) {
            console.error('❌ Database timeout or auth failed. Current user:', currentUser);
            window.location.href = 'login.html';
        }
    }, 10000);
});

// ===== Initialize Dashboard =====
function initializeDashboard() {
    try {
        console.log('🚀 Initializing dashboard...');

        // hide or remove disabled features - config loaded in script.js
        applyFeatureRestrictions();

        // Update greeting and user info
        const greeting = document.getElementById('greeting');
        if (greeting && currentUser?.name) greeting.textContent = `Hello, ${currentUser.name}!`;

        // show admin panel link for admins
        const adminLink = document.getElementById('admin-link');
        if (adminLink && currentUser.isAdmin) {
            adminLink.style.display = 'inline';
        }

        const emailElem = document.getElementById('settings-email');
        const nameElem = document.getElementById('settings-name');
        if (emailElem) emailElem.value = currentUser.email || '';
        if (nameElem) nameElem.value = currentUser.name || '';

        // Load main dashboard content
        loadSubjects?.();
        loadTasks?.('all');
        loadSchedules?.();
        updateDashboardStats?.();
        loadTodaysTasks?.();
        loadRecommendations?.();
        loadAnalytics?.();
        loadSettings?.();

        setTimeout(() => {
            switchDashboardTab('dashboard');
        }, 300);

        console.log('✅ Dashboard fully loaded');
    } catch (error) {
        console.error('Dashboard initialization error:', error);
        alert('Error loading dashboard. Please refresh.');
    }
}

// ===== Feature restriction helper =====
function applyFeatureRestrictions() {
    // called early during initialization, and also whenever config changes
    if (!FeatureConfig.subjects) {
        const menu = document.querySelector('a[href="#subjects"]');
        if (menu) menu.style.display = 'none';
        const section = document.getElementById('subjects');
        if (section) section.remove();
    }
    if (!FeatureConfig.tasks) {
        const menu = document.querySelector('a[href="#tasks"]');
        if (menu) menu.style.display = 'none';
        const section = document.getElementById('tasks');
        if (section) removeTasksSection();
    }
    if (!FeatureConfig.schedule) {
        const menu = document.querySelector('a[href="#schedule"]');
        if (menu) menu.style.display = 'none';
        const section = document.getElementById('schedule');
        if (section) section.remove();
    }
    if (!FeatureConfig.analytics) {
        const menu = document.querySelector('a[href="#analytics"]');
        if (menu) menu.style.display = 'none';
        const section = document.getElementById('analytics');
        if (section) section.remove();
    }
    if (!FeatureConfig.settings) {
        const menu = document.querySelector('a[href="#settings"]');
        if (menu) menu.style.display = 'none';
        const section = document.getElementById('settings');
        if (section) section.remove();
    }
}

// small helper used in applyFeatureRestrictions for tasks removal
function removeTasksSection() {
    const section = document.getElementById('tasks');
    if (section) section.remove();
    const filterBtns = document.querySelectorAll('.filter-btn');
    filterBtns.forEach(b => b.remove());
}

// ===== Tab Switching =====
function switchDashboardTab(tabName) {
    console.log(`Switching to tab: ${tabName}`);

    // Hide all tabs
    document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('.menu-item').forEach(item => item.classList.remove('active'));

    // Show selected tab
    const tab = document.getElementById(tabName);
    const menuItem = document.querySelector(`a[href="#${tabName}"]`);

    if (tab) {
        tab.classList.add('active');
    }
    if (menuItem) {
        menuItem.classList.add('active');
    }

    // Load data dynamically
    switch (tabName) {
        case 'subjects':
            console.log('Loading subjects...');
            loadSubjects?.();
            break;
        case 'tasks':
            console.log('Loading tasks...');
            loadTasks?.('all');
            break;
        case 'schedule':
            console.log('Loading schedule...');
            loadSchedules?.();
            break;
        case 'analytics':
            console.log('Loading analytics...');
            loadAnalytics?.();
            break;
        case 'settings':
            console.log('Loading settings...');
            loadSettings?.();
            break;
        default:
            console.log('Loading dashboard...');
            updateDashboardStats?.();
            loadTodaysTasks?.();
            loadRecommendations?.();
    }
}

// ===== Update Dashboard Stats =====
function updateDashboardStats() {
    if (!currentUser || !db) return;

    const tx = db.transaction([SUBJECTS_STORE, TASKS_STORE, SCHEDULES_STORE], 'readonly');

    // Count subjects
    tx.objectStore(SUBJECTS_STORE).index('userId').getAll(currentUser.id).onsuccess = (e) => {
        const subjects = e.target.result;
        document.getElementById('stat-subjects').textContent = subjects.length;
    };

    // Count completed tasks
    tx.objectStore(TASKS_STORE).index('userId').getAll(currentUser.id).onsuccess = (e) => {
        const tasks = e.target.result;
        const completed = tasks.filter(t => t.completed).length;
        document.getElementById('stat-completed').textContent = completed;

        // Calculate progress
        const total = tasks.length;
        const progress = total > 0 ? Math.round((completed / total) * 100) : 0;
        document.getElementById('stat-progress').textContent = progress + '%';
    };

    // Calculate study hours
    tx.objectStore(SCHEDULES_STORE).index('userId').getAll(currentUser.id).onsuccess = (e) => {
        const schedules = e.target.result;
        const totalMinutes = schedules.reduce((sum, s) => sum + (s.duration || 0), 0);
        const hours = Math.floor(totalMinutes / 60);
        document.getElementById('stat-hours').textContent = hours + 'h';
    };
}

// ===== Today's Tasks =====
function loadTodaysTasks() {
    if (!currentUser || !db) return;
    const today = new Date().toISOString().split('T')[0];
    const transaction = db.transaction([TASKS_STORE], 'readonly');
    const store = transaction.objectStore(TASKS_STORE);
    const index = store.index('userId');

    const request = index.getAll(currentUser.id);
    request.onsuccess = () => {
        const todayTasks = request.result.filter(t => t.dueDate === today && !t.completed);
        const container = document.getElementById('today-tasks');
        if (!container) return;

        if (todayTasks.length === 0) {
            container.innerHTML = '<p class="empty-state">✅ No tasks for today. Great work!</p>';
            return;
        }

        container.innerHTML = todayTasks.map(task => `
            <div class="item">
                <div class="item-header">
                    <span>${task.title}</span>
                    <button class="btn btn-primary" onclick="completeTask(${task.id})" style="padding: 6px 12px; font-size: 0.9rem;">Mark Done</button>
                </div>
                <div class="item-meta">
                    <span class="badge badge-${task.priority}">${task.priority.toUpperCase()}</span>
                    <span>${task.subjectName || 'General'}</span>
                </div>
                <p style="color: #636e72; margin-top: 8px; font-size: 0.9rem;">${task.description || ''}</p>
            </div>
        `).join('');
    };

    request.onerror = e => console.error('Error loading today\'s tasks:', e);
}

// ===== Recommendations =====
function loadRecommendations() {
    if (!currentUser || !db) return;

    const container = document.getElementById('recommendations');
    if (!container) return;

    const tx = db.transaction([SUBJECTS_STORE, TASKS_STORE], 'readonly');
    const subjectsReq = tx.objectStore(SUBJECTS_STORE).index('userId').getAll(currentUser.id);
    const tasksReq = tx.objectStore(TASKS_STORE).index('userId').getAll(currentUser.id);

    let subjects = [];
    let tasks = [];
    let completed = 0;

    subjectsReq.onsuccess = () => {
        subjects = subjectsReq.result || [];
        tasksReq.onsuccess = () => {
            tasks = tasksReq.result || [];
            completed = tasks.filter(t => t.completed).length;

            const recs = [];

            if (!subjects.length) {
                recs.push({ icon: '📚', text: 'Start by adding your first subject to track your studies!' });
            }
            if (tasks.filter(t => !t.completed).length > 5) {
                recs.push({ icon: '⚡', text: 'You have many pending tasks. Focus on high-priority ones first.' });
            }
            if (!tasks.length && subjects.length) {
                recs.push({ icon: '🎉', text: 'All tasks done! Add more tasks to keep progressing.' });
            }
            if (subjects.some(s => s.difficulty === 'hard')) {
                recs.push({ icon: '💪', text: 'You have tough subjects—allocate more time for them.' });
            }
            if (tasks.length > 0 && completed === tasks.length) {
                recs.push({ icon: '🏆', text: 'Excellent! You\'ve completed all tasks. Keep it up!' });
            }
            if (!recs.length) {
                recs.push({ icon: '⭐', text: 'You\'re doing great! Keep your consistency strong.' });
            }

            container.innerHTML = recs.map(r =>
                `<div class="recommendation"><span class="rec-icon">${r.icon}</span><p>${r.text}</p></div>`
            ).join('');
        };
    };
}

// ===== Load Subjects List =====
function loadSubjects() {
    if (!currentUser || !db) return;

    const transaction = db.transaction([SUBJECTS_STORE], 'readonly');
    const store = transaction.objectStore(SUBJECTS_STORE);
    const index = store.index('userId');

    const request = index.getAll(currentUser.id);
    request.onsuccess = () => {
        const subjects = request.result || [];
        const container = document.getElementById('subjects-list');
        if (!container) return;

        if (subjects.length === 0) {
            container.innerHTML = '<p class="empty-state">📚 No subjects yet. Create one to get started!</p>';
            return;
        }

        container.innerHTML = subjects.map(subject => `
            <div class="item">
                <div class="item-header">
                    <span style="font-size: 1.1rem;">${subject.name}</span>
                    <button class="btn btn-danger" onclick="deleteSubject(${subject.id})">Delete</button>
                </div>
                <div class="item-meta">
                    <span class="badge badge-${subject.difficulty}">${subject.difficulty.toUpperCase()}</span>
                    <span>Progress: ${subject.progress || 0}%</span>
                </div>
                <p style="color: #636e72; margin-top: 8px;">${subject.description || 'No description'}</p>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${subject.progress || 0}%"></div>
                </div>
            </div>
        `).join('');

        // Populate subject dropdown in task form
        const taskSubjectSelect = document.getElementById('task-subject');
        const scheduleSubjectSelect = document.getElementById('schedule-subject');
        if (taskSubjectSelect) {
            taskSubjectSelect.innerHTML = subjects.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
        }
        if (scheduleSubjectSelect) {
            scheduleSubjectSelect.innerHTML = subjects.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
        }
    };

    request.onerror = e => console.error('Error loading subjects:', e);
}

// ===== Load Tasks List =====
function loadTasks(filter = 'all') {
    if (!currentUser || !db) return;

    const transaction = db.transaction([TASKS_STORE, SUBJECTS_STORE], 'readonly');
    const tasksStore = transaction.objectStore(TASKS_STORE);
    const subjectsStore = transaction.objectStore(SUBJECTS_STORE);
    const index = tasksStore.index('userId');

    const request = index.getAll(currentUser.id);
    request.onsuccess = () => {
        let tasks = request.result || [];

        // Apply filter
        if (filter === 'pending') {
            tasks = tasks.filter(t => !t.completed);
        } else if (filter === 'completed') {
            tasks = tasks.filter(t => t.completed);
        } else if (filter === 'high') {
            tasks = tasks.filter(t => t.priority === 'high');
        }

        const container = document.getElementById('tasks-list');
        if (!container) return;

        if (tasks.length === 0) {
            container.innerHTML = `<p class="empty-state">✓ ${filter === 'completed' ? 'No completed tasks yet.' : 'No tasks. Create one to get started!'}</p>`;
            return;
        }

        container.innerHTML = tasks.map(task => `
            <div class="item" style="${task.completed ? 'opacity: 0.6;' : ''}">
                <div class="item-header">
                    <span style="text-decoration: ${task.completed ? 'line-through' : 'none'}; font-weight: 600;">${task.title}</span>
                    <div>
                        ${!task.completed ? `<button class="btn btn-primary" onclick="completeTask(${task.id})" style="padding: 6px 12px; font-size: 0.9rem; margin-right: 5px;">Done</button>` : ''}
                        <button class="btn btn-danger" onclick="deleteTask(${task.id})">Del</button>
                    </div>
                </div>
                <div class="item-meta">
                    <span class="badge badge-${task.priority}">${task.priority.toUpperCase()}</span>
                    <span class="badge ${task.completed ? 'badge-completed' : 'badge-pending'}">${task.completed ? 'COMPLETED' : 'PENDING'}</span>
                    <span>📅 ${task.dueDate}</span>
                </div>
                <p style="color: #636e72; margin-top: 8px; font-size: 0.9rem;">${task.description || 'No description'}</p>
            </div>
        `).join('');
    };

    request.onerror = e => console.error('Error loading tasks:', e);
}

// ===== Load Schedule List =====
function loadSchedules() {
    if (!currentUser || !db) return;

    const transaction = db.transaction([SCHEDULES_STORE, SUBJECTS_STORE], 'readonly');
    const schedulesStore = transaction.objectStore(SCHEDULES_STORE);
    const index = schedulesStore.index('userId');

    const request = index.getAll(currentUser.id);
    request.onsuccess = () => {
        const schedules = request.result || [];
        const container = document.getElementById('schedule-list');
        if (!container) return;

        if (schedules.length === 0) {
            container.innerHTML = '<p class="empty-state">⏰ No scheduled sessions yet. Plan your study sessions!</p>';
            return;
        }

        // Sort by date
        schedules.sort((a, b) => new Date(a.date) - new Date(b.date));

        container.innerHTML = schedules.map(schedule => `
            <div class="item">
                <div class="item-header">
                    <span style="font-weight: 600; font-size: 1.05rem;">📖 ${schedule.subjectName || 'Study Session'}</span>
                    <button class="btn btn-danger" onclick="deleteSchedule(${schedule.id})">Delete</button>
                </div>
                <div class="item-meta">
                    <span>📅 ${schedule.date}</span>
                    <span>⏱️ ${schedule.startTime} (${schedule.duration} min)</span>
                </div>
                <p style="color: #636e72; margin-top: 8px;">${schedule.notes || 'No notes'}</p>
            </div>
        `).join('');
    };

    request.onerror = e => console.error('Error loading schedules:', e);
}

// ===== Analytics =====
function loadAnalytics() {
    if (!currentUser || !db) return;
    const tx = db.transaction([SUBJECTS_STORE, TASKS_STORE, SCHEDULES_STORE], 'readonly');

    // Subject performance
    const subjectsReq = tx.objectStore(SUBJECTS_STORE).index('userId').getAll(currentUser.id);
    subjectsReq.onsuccess = () => {
        const subjects = subjectsReq.result || [];
        const container = document.getElementById('subject-performance');
        if (!container) return;

        if (subjects.length === 0) {
            container.innerHTML = '<p class="empty-state">Add subjects to track performance</p>';
            return;
        }

        container.innerHTML = subjects.map(s => `
            <div style="margin-bottom: 15px;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                    <span style="font-weight: 600;">${s.name}</span>
                    <span style="color: #0984e3; font-weight: bold;">${s.progress || 0}%</span>
                </div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: ${s.progress || 0}%; background: linear-gradient(90deg, #0984e3, #74b9ff);"></div>
                </div>
            </div>
        `).join('');
    };

    // Task completion
    const tasksReq = tx.objectStore(TASKS_STORE).index('userId').getAll(currentUser.id);
    tasksReq.onsuccess = () => {
        const tasks = tasksReq.result || [];
        const elem = document.getElementById('completion-rate');
        if (!elem) return;
        if (!tasks.length) return elem.textContent = '0% Completed';
        const completed = tasks.filter(t => t.completed).length;
        elem.textContent = `${Math.round((completed / tasks.length) * 100)}% (${completed}/${tasks.length})`;
    };

    // Weekly hours
    const schedReq = tx.objectStore(SCHEDULES_STORE).index('userId').getAll(currentUser.id);
    schedReq.onsuccess = () => {
        const schedules = schedReq.result || [];
        const totalHours = (schedules.reduce((sum, s) => sum + (s.duration || 0), 0) / 60).toFixed(1);
        const elem = document.getElementById('weekly-time');
        if (elem) elem.textContent = totalHours;
    };

    // Calculate streaks
    const streakElem = document.getElementById('streak');
    if (streakElem) {
        tasksReq.onsuccess = () => {
            const tasks = tasksReq.result || [];
            const today = new Date();
            let streak = 0;

            for (let i = 0; i < 365; i++) {
                const d = new Date(today);
                d.setDate(d.getDate() - i);
                const dateStr = d.toISOString().split('T')[0];

                if (tasks.some(t => t.dueDate === dateStr && t.completed)) {
                    streak++;
                } else if (i > 0) {
                    break;
                }
            }
            streakElem.textContent = streak;
        };
    }
}

// ===== Load Settings =====
function loadSettings() {
    if (!currentUser) return;

    // populate profile
    const nameElem = document.getElementById('settings-name');
    const emailElem = document.getElementById('settings-email');
    if (nameElem) nameElem.value = currentUser.name || '';
    if (emailElem) emailElem.value = currentUser.email || '';

    // populate other preferences
    const goal = localStorage.getItem('studyGoal') || 2;
    const notifications = localStorage.getItem('notifications') || 'enabled';
    const goalElem = document.getElementById('settings-goal');
    const notifElem = document.getElementById('settings-notifications');
    if (goalElem) goalElem.value = goal;
    if (notifElem) notifElem.value = notifications;
}

// ===== Update Settings =====
function updateSettings(event) {
    event.preventDefault();
    if (!currentUser || !db) return;

    const name = document.getElementById('settings-name')?.value || '';
    const email = document.getElementById('settings-email')?.value || '';
    const goal = document.getElementById('settings-goal')?.value || 2;
    const notifications = document.getElementById('settings-notifications')?.value || 'enabled';

    // update local user and persistence
    currentUser.name = name;
    currentUser.email = email;
    localStorage.setItem('currentUser', JSON.stringify(currentUser));
    localStorage.setItem('studyGoal', goal);
    localStorage.setItem('notifications', notifications);

    // update user record in IndexedDB
    const tx = db.transaction([USERS_STORE], 'readwrite');
    const store = tx.objectStore(USERS_STORE);
    const req = store.get(currentUser.id);
    req.onsuccess = (e) => {
        const user = e.target.result;
        if (user) {
            user.name = name;
            user.email = email;
            user.settings = { goal, notifications };
            store.put(user);
        }
    };

    alert('✓ Settings saved successfully!');
}

// ===== Complete Task =====
function completeTask(taskId) {
    if (!currentUser || !db) return;

    const transaction = db.transaction([TASKS_STORE], 'readwrite');
    const store = transaction.objectStore(TASKS_STORE);
    const request = store.get(taskId);

    request.onsuccess = () => {
        const task = request.result;
        task.completed = !task.completed;
        store.put(task);
        console.log('Task', taskId, 'toggled:', task.completed);
        loadTasks('all');
        updateDashboardStats();
        loadAnalytics();
    };
}

// ===== Logout =====
function logoutUser() {
    if (confirm('Are you sure you want to logout?')) {
        currentUser = null;
        localStorage.removeItem('currentUser');
        window.location.href = 'login.html';
    }
}

// ===== Responsive Sidebar =====
window.addEventListener('resize', () => {
    if (window.innerWidth > 768) {
        document.querySelector('.sidebar')?.classList.remove('open');
    }
});

document.addEventListener('click', e => {
    if (e.target.classList.contains('menu-item') && window.innerWidth <= 768) {
        document.querySelector('.sidebar')?.classList.remove('open');
    }
});

// Mobile menu toggle
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    if (sidebar) {
        sidebar.classList.toggle('open');
    }
}
