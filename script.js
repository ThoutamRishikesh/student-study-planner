// ===== Browser Compatibility & Feature Detection =====

// Check for required browser features
const BrowserCompat = {
    hasIndexedDB: !!window.indexedDB,
    hasLocalStorage: function () {
        try {
            localStorage.setItem('test', 'test');
            localStorage.removeItem('test');
            return true;
        } catch (err) {
            return false;
        }
    }(),
    isTouchDevice: function () {
        return (('ontouchstart' in window) ||
            (navigator.maxTouchPoints > 0) ||
            (navigator.msMaxTouchPoints > 0));
    }(),
    isOnline: navigator.onLine,
    isIOS: /iPad|iPhone|iPod/.test(navigator.userAgent),
    isAndroid: /Android/.test(navigator.userAgent),
    isWindows: navigator.platform.indexOf('Win') > -1,
    isMac: navigator.platform.indexOf('Mac') > -1,
    isLinux: navigator.platform.indexOf('Linux') > -1
};

// Listen for online status changes
window.addEventListener('online', () => {
    BrowserCompat.isOnline = true;
    console.log('✓ Back online');
});

window.addEventListener('offline', () => {
    BrowserCompat.isOnline = false;
    console.log('⚠ Going offline - data will sync when back online');
});

// Check browser compatibility on load
if (!BrowserCompat.hasIndexedDB) {
    console.warn('⚠ IndexedDB not available - using localStorage fallback');
}

if (!BrowserCompat.hasLocalStorage) {
    console.warn('⚠ LocalStorage not available - session persistence limited');
}

// ===== Service Worker Registration (Offline Support) =====
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('service-worker.js')
            .then((registration) => {
                console.log('✓ Service Worker registered - offline mode enabled');
            })
            .catch((error) => {
                console.log('ℹ Service Worker not available - working online only');
            });
    });
}

// ===== IndexedDB Database Setup =====
const DB_NAME = 'StudentStudyDB';
const DB_VERSION = 1;
const USERS_STORE = 'users';
const SUBJECTS_STORE = 'subjects';
const TASKS_STORE = 'tasks';
const SCHEDULES_STORE = 'schedules';

let db;

// Initialize Database
let dbReady = false;

function initializeDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onerror = () => {
            console.error('Database open failed:', request.error);
            reject(request.error);
        };

        request.onsuccess = () => {
            db = request.result;
            dbReady = true;
            console.log('Database initialized successfully');
            resolve(db);
        };

        request.onupgradeneeded = (event) => {
            db = event.target.result;
            console.log('Database upgrade needed');

            // Users Store
            if (!db.objectStoreNames.contains(USERS_STORE)) {
                db.createObjectStore(USERS_STORE, { keyPath: 'id', autoIncrement: true });
            }

            // Subjects Store
            if (!db.objectStoreNames.contains(SUBJECTS_STORE)) {
                const subjectsStore = db.createObjectStore(SUBJECTS_STORE, { keyPath: 'id', autoIncrement: true });
                subjectsStore.createIndex('userId', 'userId', { unique: false });
            }

            // Tasks Store
            if (!db.objectStoreNames.contains(TASKS_STORE)) {
                const tasksStore = db.createObjectStore(TASKS_STORE, { keyPath: 'id', autoIncrement: true });
                tasksStore.createIndex('userId', 'userId', { unique: false });
                tasksStore.createIndex('subjectId', 'subjectId', { unique: false });
            }

            // Schedules Store
            if (!db.objectStoreNames.contains(SCHEDULES_STORE)) {
                const schedulesStore = db.createObjectStore(SCHEDULES_STORE, { keyPath: 'id', autoIncrement: true });
                schedulesStore.createIndex('userId', 'userId', { unique: false });
            }
        };
    });
}

// Initialize DB on page load
initializeDB()
    .then(() => {
        console.log('App: Database ready');
        ensureAdminUser(); // make sure default admin exists
    })
    .catch(error => console.error('Database initialization failed:', error));

// create default administrator account if none exists
function ensureAdminUser() {
    if (!db) return;
    const transaction = db.transaction([USERS_STORE], 'readwrite');
    const store = transaction.objectStore(USERS_STORE);
    const request = store.getAll();
    request.onsuccess = () => {
        const users = request.result || [];
        if (!users.some(u => u.isAdmin)) {
            const admin = {
                name: 'Administrator',
                email: 'admin@example.com',
                password: 'admin123',
                isAdmin: true,
                createdAt: new Date().toISOString()
            };
            store.add(admin);
            console.log('✔ Default admin user created - email:', admin.email);
        }
    };
}

// ===== Authentication Functions =====
let currentUser = null;

// ===== Feature Configuration (controlled by admin) =====
const FEATURE_CONFIG_KEY = 'featureConfig';
let FeatureConfig = {
    subjects: true,
    tasks: true,
    schedule: true,
    analytics: true,
    settings: true,
    signup: true // allow new registrations
};

function loadFeatureConfig() {
    const cfg = localStorage.getItem(FEATURE_CONFIG_KEY);
    if (cfg) {
        try { FeatureConfig = JSON.parse(cfg); }
        catch (e) { console.error('Invalid feature config data', e); }
    }
}

function saveFeatureConfig() {
    localStorage.setItem(FEATURE_CONFIG_KEY, JSON.stringify(FeatureConfig));
}

// load right away so other code can rely on it
loadFeatureConfig();

// Restore user from localStorage on page load
(function () {
    const userString = localStorage.getItem('currentUser');
    if (userString) {
        try {
            currentUser = JSON.parse(userString);
            // ensure boolean flag exists
            currentUser.isAdmin = !!currentUser.isAdmin;
            console.log('✓ User session restored from localStorage');
        } catch (error) {
            console.error('Error restoring user from localStorage:', error);
            localStorage.removeItem('currentUser');
        }
    }
})();

function signUpUser(name, email, password) {
    // check if signups are allowed
    if (!checkFeature('signup')) {
        const messageElem = document.getElementById('signup-message');
        if (messageElem) {
            messageElem.textContent = '✗ New registrations are currently disabled.';
            messageElem.classList.add('error');
            messageElem.classList.remove('success');
        }
        return;
    }

    // Validate inputs
    if (!name || !email || !password) {
        const messageElem = document.getElementById('signup-message');
        if (messageElem) {
            messageElem.textContent = 'All fields are required!';
            messageElem.classList.add('error');
            messageElem.classList.remove('success');
        }
        return;
    }

    // prevent creation of reserved admin account via signup
    if (email.toLowerCase() === 'admin@example.com') {
        const messageElem = document.getElementById('signup-message');
        if (messageElem) {
            messageElem.textContent = '✗ Cannot register using an administrator email.';
            messageElem.classList.add('error');
            messageElem.classList.remove('success');
        }
        return;
    }

    // basic email format check (type="email" input already helps but double-check)
    const emailPattern = /^\S+@\S+\.\S+$/;
    if (!emailPattern.test(email)) {
        const messageElem = document.getElementById('signup-message');
        if (messageElem) {
            messageElem.textContent = '✗ Invalid email address format.';
            messageElem.classList.add('error');
            messageElem.classList.remove('success');
        }
        return;
    }

    // Wait for database to be ready
    if (!dbReady) {
        console.log('Waiting for database...');
        const messageElem = document.getElementById('signup-message');
        if (messageElem) {
            messageElem.textContent = 'Initializing database, please wait...';
            messageElem.classList.add('error');
        }
        setTimeout(() => signUpUser(name, email, password), 500);
        return;
    }

    try {
        const transaction = db.transaction([USERS_STORE], 'readwrite');
        const store = transaction.objectStore(USERS_STORE);

        // Check if email already exists
        const getAllRequest = store.getAll();

        getAllRequest.onerror = () => {
            console.error('Error checking emails:', getAllRequest.error);
            const messageElem = document.getElementById('signup-message');
            if (messageElem) {
                messageElem.textContent = 'Database error. Please try again.';
                messageElem.classList.add('error');
                messageElem.classList.remove('success');
            }
        };

        getAllRequest.onsuccess = () => {
            const users = getAllRequest.result;
            console.log('Existing users:', users);

            // Check for duplicate email
            if (users.some(u => u.email === email)) {
                const messageElem = document.getElementById('signup-message');
                if (messageElem) {
                    messageElem.textContent = 'Email already registered! Try logging in.';
                    messageElem.classList.add('error');
                    messageElem.classList.remove('success');
                }
                return;
            }

            // Add new user
            const user = {
                name: name,
                email: email,
                password: password,
                isAdmin: false, // new accounts are always normal users
                createdAt: new Date().toISOString()
            };

            const addRequest = store.add(user);

            addRequest.onerror = () => {
                console.error('Error adding user:', addRequest.error);
                const messageElem = document.getElementById('signup-message');
                if (messageElem) {
                    messageElem.textContent = 'Error creating account. Please try again.';
                    messageElem.classList.add('error');
                    messageElem.classList.remove('success');
                }
            };

            addRequest.onsuccess = () => {
                console.log('User created with ID:', addRequest.result);
                currentUser = {
                    id: addRequest.result,
                    name: name,
                    email: email
                };
                localStorage.setItem('currentUser', JSON.stringify(currentUser));

                const messageElem = document.getElementById('signup-message');
                if (messageElem) {
                    messageElem.textContent = '✓ Account created successfully! Redirecting...';
                    messageElem.classList.add('success');
                    messageElem.classList.remove('error');
                }

                setTimeout(() => {
                    window.location.href = 'dashboard.html';
                }, 1500);
            };
        };

        transaction.onerror = () => {
            console.error('Transaction error:', transaction.error);
            const messageElem = document.getElementById('signup-message');
            if (messageElem) {
                messageElem.textContent = 'Database transaction failed. Please try again.';
                messageElem.classList.add('error');
                messageElem.classList.remove('success');
            }
        };

    } catch (error) {
        console.error('Signup error:', error);
        const messageElem = document.getElementById('signup-message');
        if (messageElem) {
            messageElem.textContent = 'An error occurred. Please try again.';
            messageElem.classList.add('error');
            messageElem.classList.remove('success');
        }
    }
}

function signInUser(email, password) {
    // Validate inputs
    if (!email || !password) {
        const messageElem = document.getElementById('signin-message');
        if (messageElem) {
            messageElem.textContent = 'Email and password are required!';
            messageElem.classList.add('error');
            messageElem.classList.remove('success');
        }
        return;
    }

    // reject emails containing disallowed characters (special symbols)
    // allow only letters, numbers, dot, underscore, plus, hyphen before @
    const simplePattern = /^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
    if (!simplePattern.test(email)) {
        const messageElem = document.getElementById('signin-message');
        if (messageElem) {
            messageElem.textContent = "✗ Email doesn't exist.";
            messageElem.classList.add('error');
            messageElem.classList.remove('success');
        }
        return;
    }

    // Wait for database to be ready
    if (!dbReady) {
        console.log('Waiting for database...');
        const messageElem = document.getElementById('signin-message');
        if (messageElem) {
            messageElem.textContent = 'Initializing database, please wait...';
            messageElem.classList.add('error');
        }
        setTimeout(() => signInUser(email, password), 500);
        return;
    }

    try {
        const transaction = db.transaction([USERS_STORE], 'readonly');
        const store = transaction.objectStore(USERS_STORE);

        const getAllRequest = store.getAll();

        getAllRequest.onerror = () => {
            console.error('Error retrieving users:', getAllRequest.error);
            const messageElem = document.getElementById('signin-message');
            if (messageElem) {
                messageElem.textContent = 'Database error. Please try again.';
                messageElem.classList.add('error');
                messageElem.classList.remove('success');
            }
        };

        getAllRequest.onsuccess = () => {
            const users = getAllRequest.result;
            console.log('Total users in database:', users.length);
            console.log('Looking for:', email);

            // first check whether the email exists at all
            const userByEmail = users.find(u => u.email === email);
            if (!userByEmail) {
                console.log('Login failed: email not registered');
                const messageElem = document.getElementById('signin-message');
                if (messageElem) {
                    messageElem.textContent = '✗ Email not found. Please sign up first.';
                    messageElem.classList.add('error');
                    messageElem.classList.remove('success');
                }
                return;
            }

            if (userByEmail.password !== password) {
                console.log('Login failed: wrong password for', email);
                const messageElem = document.getElementById('signin-message');
                if (messageElem) {
                    messageElem.textContent = '✗ Incorrect password.';
                    messageElem.classList.add('error');
                    messageElem.classList.remove('success');
                }
                return;
            }

            // credentials correct
            console.log('User found:', userByEmail.name);
            currentUser = {
                id: userByEmail.id,
                name: userByEmail.name,
                email: userByEmail.email,
                isAdmin: !!userByEmail.isAdmin
            };
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            console.log('✓ currentUser set:', currentUser);

            const messageElem = document.getElementById('signin-message');
            if (messageElem) {
                messageElem.textContent = '✓ Login successful! Redirecting...';
                messageElem.classList.add('success');
                messageElem.classList.remove('error');
            }

            // Redirect immediately based on role
            if (currentUser.isAdmin) {
                window.location.href = 'admin.html';
            } else {
                window.location.href = 'dashboard.html';
            }
        };

        transaction.onerror = () => {
            console.error('Transaction error:', transaction.error);
            const messageElem = document.getElementById('signin-message');
            if (messageElem) {
                messageElem.textContent = 'Database error. Please try again.';
                messageElem.classList.add('error');
                messageElem.classList.remove('success');
            }
        };

    } catch (error) {
        console.error('Sign in error:', error);
        const messageElem = document.getElementById('signin-message');
        if (messageElem) {
            messageElem.textContent = 'An error occurred. Please try again.';
            messageElem.classList.add('error');
            messageElem.classList.remove('success');
        }
    }
}

function logoutUser() {
    currentUser = null;
    localStorage.removeItem('currentUser');
    window.location.href = 'index.html';
}

// ===== Utility for feature checking =====
function checkFeature(feature) {
    if (!FeatureConfig[feature]) {
        alert('⚠ This feature has been disabled by the administrator.');
        return false;
    }
    return true;
}

// ===== Admin-specific functions =====
function checkAdminAuth() {
    if (!currentUser || !currentUser.isAdmin) {
        window.location.href = 'login.html';
        return false;
    }
    return true;
}

function loadUsers() {
    if (!checkAdminAuth()) return;
    if (!db) {
        console.log('Database not ready for loading users');
        return;
    }
    try {
        const transaction = db.transaction([USERS_STORE], 'readonly');
        const store = transaction.objectStore(USERS_STORE);
        const req = store.getAll();
        req.onsuccess = () => {
            const users = req.result || [];
            console.log('Users loaded:', users.length);
            const tbody = document.querySelector('#users-table tbody');
            if (!tbody) return;
            tbody.innerHTML = users.map(u => `
                <tr>
                    <td>${u.id}</td>
                    <td>${u.name}</td>
                    <td>${u.email}</td>
                    <td>${u.isAdmin ? 'Admin' : 'User'}</td>
                    <td>
                        ${u.email !== 'admin@example.com' ? `<button onclick="toggleUserAdmin(${u.id}, ${u.isAdmin ? 'false' : 'true'})">${u.isAdmin ? 'Revoke Admin' : 'Make Admin'}</button>` : ''}
                        ${u.email !== 'admin@example.com' ? `<button onclick="deleteUserById(${u.id})">Delete</button>` : ''}
                    </td>
                </tr>
            `).join('');
        };
        req.onerror = (e) => {
            console.error('Error loading users:', e);
        };
    } catch (error) {
        console.error('Error in loadUsers:', error);
    }
}

function toggleUserAdmin(userId, makeAdmin) {
    if (!checkAdminAuth() || !db) return;
    const transaction = db.transaction([USERS_STORE], 'readwrite');
    const store = transaction.objectStore(USERS_STORE);
    const req = store.get(userId);
    req.onsuccess = () => {
        const user = req.result;
        if (!user) return;
        user.isAdmin = makeAdmin;
        store.put(user);
        loadUsers();
    };
}

function deleteUserById(userId) {
    if (!checkAdminAuth() || !db) return;
    if (!confirm('Are you sure you want to delete this user?')) return;
    const transaction = db.transaction([USERS_STORE], 'readwrite');
    const store = transaction.objectStore(USERS_STORE);
    store.delete(userId);
    transaction.oncomplete = () => {
        loadUsers();
    };
}

function initializeAdminPanel() {
    if (!checkAdminAuth()) return;
    loadUsers();
    // initialize feature toggles
    document.getElementById('feature-subjects').checked = !!FeatureConfig.subjects;
    document.getElementById('feature-tasks').checked = !!FeatureConfig.tasks;
    document.getElementById('feature-schedule').checked = !!FeatureConfig.schedule;
    document.getElementById('feature-analytics').checked = !!FeatureConfig.analytics;
    document.getElementById('feature-settings').checked = !!FeatureConfig.settings;
    const signupCheckbox = document.getElementById('feature-signup');
    if (signupCheckbox) signupCheckbox.checked = !!FeatureConfig.signup;
}

function toggleFeature(feature) {
    if (!checkAdminAuth()) return;
    FeatureConfig[feature] = !FeatureConfig[feature];
    saveFeatureConfig();
    alert(`${feature} feature is now ${FeatureConfig[feature] ? 'enabled' : 'disabled'}.`);
    // if dashboard is open, apply immediately
    try { applyFeatureRestrictions(); } catch (_e) { }
}

// ===== AI Planning (simple placeholder) =====
function generateAIPlan() {
    const plans = [
        'Study Math for 2 hours, then review Biology notes with 5‑minute breaks every half hour.',
        'Begin with Chemistry homework, follow with Physics problem set, finish with a quick recap.',
        'Alternate subjects every 45 minutes starting with English essay and ending with History revision.',
        'Allocate 1 hour to each subject: Math, Science, Literature, then relax with a short quiz.'
    ];
    const choice = plans[Math.floor(Math.random() * plans.length)];
    // show in hero if available or dashboard
    const heroOut = document.getElementById('ai-hero-output');
    const dashOut = document.getElementById('ai-plan-output');
    if (heroOut) heroOut.textContent = choice;
    if (dashOut) dashOut.textContent = choice;
}

// Check if user is logged in
function checkAuth() {
    const userString = localStorage.getItem('currentUser');
    if (userString) {
        currentUser = JSON.parse(userString);
        return true;
    } else if (window.location.pathname.includes('dashboard.html')) {
        window.location.href = 'login.html';
        return false;
    }
    return false;
}

// ===== Subject Functions =====
function addSubject(event) {
    event.preventDefault();

    if (!checkFeature('subjects')) return; // admin control
    if (!currentUser) return;

    const name = document.getElementById('subject-name').value;
    const difficulty = document.getElementById('subject-difficulty').value;
    const description = document.getElementById('subject-description').value;

    const transaction = db.transaction([SUBJECTS_STORE], 'readwrite');
    const store = transaction.objectStore(SUBJECTS_STORE);

    const subject = {
        userId: currentUser.id,
        name: name,
        difficulty: difficulty,
        description: description,
        createdAt: new Date().toISOString(),
        progress: 0
    };

    store.add(subject);

    transaction.oncomplete = () => {
        closeSubjectForm();
        document.getElementById('subject-name').value = '';
        document.getElementById('subject-difficulty').value = '';
        document.getElementById('subject-description').value = '';
        loadSubjects();
        updateDashboardStats();
    };
}

function loadSubjects() {
    if (!checkFeature('subjects')) return;
    if (!currentUser) return;

    const transaction = db.transaction([SUBJECTS_STORE], 'readonly');
    const store = transaction.objectStore(SUBJECTS_STORE);
    const index = store.index('userId');

    const request = index.getAll(currentUser.id);
    request.onsuccess = () => {
        const subjects = request.result;
        const list = document.getElementById('subjects-list');

        if (subjects.length === 0) {
            list.innerHTML = '<p class="empty-state">No subjects yet. Add your first subject!</p>';
        } else {
            list.innerHTML = subjects.map(subject => `
                <div class="subject-card">
                    <h4>${subject.name}</h4>
                    <p><strong>Difficulty:</strong> ${subject.difficulty}</p>
                    ${subject.description ? `<p>${subject.description}</p>` : ''}
                    <div class="subject-progress">
                        <div class="progress-fill" style="width: ${subject.progress}%"></div>
                    </div>
                    <p style="font-size: 0.9rem; opacity: 0.9;">Progress: ${subject.progress}%</p>
                    <div class="subject-actions">
                        <button onclick="editSubject(${subject.id})">Edit</button>
                        <button onclick="deleteSubject(${subject.id})">Delete</button>
                    </div>
                </div>
            `).join('');
        }
    };
}

function deleteSubject(subjectId) {
    if (confirm('Are you sure you want to delete this subject?')) {
        const transaction = db.transaction([SUBJECTS_STORE], 'readwrite');
        const store = transaction.objectStore(SUBJECTS_STORE);
        store.delete(subjectId);

        transaction.oncomplete = () => {
            loadSubjects();
            updateDashboardStats();
        };
    }
}

function openSubjectForm() {
    const form = document.getElementById('subjectForm');
    if (form) {
        // reset fields
        document.getElementById('subject-name').value = '';
        document.getElementById('subject-difficulty').value = '';
        document.getElementById('subject-description').value = '';
        form.style.display = 'block';
    }
}

function closeSubjectForm() {
    const form = document.getElementById('subjectForm');
    if (form) {
        form.style.display = 'none';
    }
}

// ===== Task Functions =====
function addTask(event) {
    event.preventDefault();

    if (!checkFeature('tasks')) return;
    if (!currentUser) return;

    const title = document.getElementById('task-title').value;
    const subjectId = parseInt(document.getElementById('task-subject').value);
    const priority = document.getElementById('task-priority').value;
    const dueDate = document.getElementById('task-date').value;
    const description = document.getElementById('task-description').value;

    const transaction = db.transaction([TASKS_STORE], 'readwrite');
    const store = transaction.objectStore(TASKS_STORE);

    const task = {
        userId: currentUser.id,
        subjectId: subjectId,
        title: title,
        priority: priority,
        dueDate: dueDate,
        description: description,
        completed: false,
        createdAt: new Date().toISOString()
    };

    store.add(task);

    transaction.oncomplete = () => {
        closeTaskForm();
        document.getElementById('task-title').value = '';
        document.getElementById('task-subject').value = '';
        document.getElementById('task-priority').value = 'medium';
        document.getElementById('task-date').value = '';
        document.getElementById('task-description').value = '';
        loadTasks('all');
        updateDashboardStats();
    };
}

function loadTasks(filter = 'all') {
    if (!checkFeature('tasks')) return;
    if (!currentUser) return;

    const transaction = db.transaction([TASKS_STORE], 'readonly');
    const store = transaction.objectStore(TASKS_STORE);
    const index = store.index('userId');

    const request = index.getAll(currentUser.id);
    request.onsuccess = () => {
        let tasks = request.result;

        if (filter === 'pending') {
            tasks = tasks.filter(t => !t.completed);
        } else if (filter === 'completed') {
            tasks = tasks.filter(t => t.completed);
        }

        const list = document.getElementById('tasks-list');
        if (tasks.length === 0) {
            list.innerHTML = '<p class="empty-state">No tasks found</p>';
        } else {
            list.innerHTML = tasks.map(task => `
                <div class="task-item-full">
                    <div class="task-info">
                        <h4>${task.title}</h4>
                        <p>Due: ${new Date(task.dueDate).toLocaleDateString()}</p>
                        <span class="task-priority priority-${task.priority}">${task.priority.toUpperCase()}</span>
                    </div>
                    <div class="task-actions">
                        <button class="task-complete" onclick="completeTask(${task.id})">
                            ${task.completed ? '✓ Completed' : 'Complete'}
                        </button>
                        <button class="task-delete" onclick="deleteTask(${task.id})">Delete</button>
                    </div>
                </div>
            `).join('');
        }
    };
}

function completeTask(taskId) {
    const transaction = db.transaction([TASKS_STORE], 'readwrite');
    const store = transaction.objectStore(TASKS_STORE);

    const getRequest = store.get(taskId);
    getRequest.onsuccess = () => {
        const task = getRequest.result;
        task.completed = !task.completed;
        store.put(task);

        transaction.oncomplete = () => {
            loadTasks('all');
            updateDashboardStats();
        };
    };
}

function deleteTask(taskId) {
    if (confirm('Are you sure you want to delete this task?')) {
        const transaction = db.transaction([TASKS_STORE], 'readwrite');
        const store = transaction.objectStore(TASKS_STORE);
        store.delete(taskId);

        transaction.oncomplete = () => {
            loadTasks('all');
            updateDashboardStats();
        };
    }
}

function filterTasks(filter) {
    document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
    // Find and activate the clicked button
    const buttons = document.querySelectorAll('.filter-btn');
    buttons.forEach(btn => {
        if (btn.textContent.toLowerCase().includes(filter.toLowerCase()) ||
            (filter === 'all' && btn.textContent.toLowerCase().includes('all'))) {
            btn.classList.add('active');
        }
    });
    loadTasks(filter);
}

function openTaskForm() {
    if (!currentUser) return;

    // Populate subject dropdown
    const transaction = db.transaction([SUBJECTS_STORE], 'readonly');
    const store = transaction.objectStore(SUBJECTS_STORE);
    const index = store.index('userId');

    const request = index.getAll(currentUser.id);
    request.onsuccess = () => {
        const subjects = request.result;
        const select = document.getElementById('task-subject');

        if (subjects.length === 0) {
            select.innerHTML = '<option value="">Add a subject first</option>';
            alert('Please add a subject first before creating tasks!');
            closeTaskForm();
            return;
        }

        select.innerHTML = subjects.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
        // clear fields
        document.getElementById('task-title').value = '';
        document.getElementById('task-priority').value = 'medium';
        document.getElementById('task-date').value = '';
        document.getElementById('task-description').value = '';

        const form = document.getElementById('taskForm');
        if (form) form.style.display = 'block';
    };
}

function closeTaskForm() {
    const form = document.getElementById('taskForm');
    if (form) form.style.display = 'none';
}

// ===== Schedule Functions =====
function addSchedule(event) {
    event.preventDefault();

    if (!checkFeature('schedule')) return;
    if (!currentUser) return;

    const subjectId = parseInt(document.getElementById('schedule-subject').value);
    const date = document.getElementById('schedule-date').value;
    const start = document.getElementById('schedule-start').value;
    const duration = parseInt(document.getElementById('schedule-duration').value);
    const notes = document.getElementById('schedule-notes').value;

    const transaction = db.transaction([SCHEDULES_STORE], 'readwrite');
    const store = transaction.objectStore(SCHEDULES_STORE);

    const schedule = {
        userId: currentUser.id,
        subjectId: subjectId,
        date: date,
        startTime: start,
        duration: duration,
        notes: notes,
        createdAt: new Date().toISOString()
    };

    store.add(schedule);

    transaction.oncomplete = () => {
        closeScheduleForm();
        document.getElementById('schedule-subject').value = '';
        document.getElementById('schedule-date').value = '';
        document.getElementById('schedule-start').value = '';
        document.getElementById('schedule-duration').value = '60';
        document.getElementById('schedule-notes').value = '';
        loadSchedules();
        updateDashboardStats();
    };
}

function loadSchedules() {
    if (!checkFeature('schedule')) return;
    if (!currentUser) return;

    const transaction = db.transaction([SCHEDULES_STORE, SUBJECTS_STORE], 'readonly');
    const scheduleStore = transaction.objectStore(SCHEDULES_STORE);
    const subjectStore = transaction.objectStore(SUBJECTS_STORE);
    const index = scheduleStore.index('userId');

    const request = index.getAll(currentUser.id);
    request.onsuccess = () => {
        const schedules = request.result;
        const view = document.getElementById('schedule-list');

        if (schedules.length === 0) {
            if (view) view.innerHTML = '<p class="empty-state">No schedules created yet</p>';
        } else {
            // Build schedules with subject names - async handling
            let htmlContent = '';
            let processed = 0;

            schedules.forEach((schedule) => {
                const getSubjectRequest = subjectStore.get(schedule.subjectId);

                getSubjectRequest.onsuccess = () => {
                    let subjectName = 'Unknown Subject';
                    if (getSubjectRequest.result) {
                        subjectName = getSubjectRequest.result.name;
                    }

                    htmlContent += `
                        <div class="schedule-card">
                            <h4>📚 ${subjectName}</h4>
                            <p><strong>Date:</strong> ${schedule.date}</p>
                            <p><strong>Start:</strong> ${schedule.startTime}</p>
                            <p><strong>Duration:</strong> ${schedule.duration} minutes</p>
                            <button onclick="deleteSchedule(${schedule.id})" style="margin-top: 1rem; width: 100%; padding: 0.5rem; background: #fee2e2; border: none; border-radius: 0.4rem; cursor: pointer; color: #7f1d1d; font-weight: 600;">Delete</button>
                        </div>
                    `;

                    processed++;
                    if (processed === schedules.length) {
                        view.innerHTML = htmlContent;
                    }
                };
            });
        }
    };
}

function deleteSchedule(scheduleId) {
    if (confirm('Are you sure you want to delete this schedule?')) {
        const transaction = db.transaction([SCHEDULES_STORE], 'readwrite');
        const store = transaction.objectStore(SCHEDULES_STORE);
        store.delete(scheduleId);

        transaction.oncomplete = () => {
            loadSchedules();
            updateDashboardStats();
        };
    }
}

function openScheduleForm() {
    if (!currentUser) return;

    // Populate subject dropdown
    const transaction = db.transaction([SUBJECTS_STORE], 'readonly');
    const store = transaction.objectStore(SUBJECTS_STORE);
    const index = store.index('userId');

    const request = index.getAll(currentUser.id);
    request.onsuccess = () => {
        const subjects = request.result;
        const select = document.getElementById('schedule-subject');

        if (subjects.length === 0) {
            select.innerHTML = '<option value="">Add a subject first</option>';
            alert('Please add a subject first before creating schedules!');
            closeScheduleForm();
            return;
        }

        select.innerHTML = subjects.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
        // clear inputs
        document.getElementById('schedule-date').value = '';
        document.getElementById('schedule-start').value = '';
        document.getElementById('schedule-duration').value = '60';
        document.getElementById('schedule-notes').value = '';

        const form = document.getElementById('scheduleForm');
        if (form) form.style.display = 'block';
    };
}

function closeScheduleForm() {
    const form = document.getElementById('scheduleForm');
    if (form) form.style.display = 'none';
}

// ===== Utility Functions =====
function updateDashboardStats() {
    if (!currentUser) return;

    const transaction = db.transaction([SUBJECTS_STORE, TASKS_STORE], 'readonly');
    const subjectStore = transaction.objectStore(SUBJECTS_STORE);
    const taskStore = transaction.objectStore(TASKS_STORE);

    // Count subjects
    const subjectIndex = subjectStore.index('userId');
    const subjectRequest = subjectIndex.getAll(currentUser.id);
    subjectRequest.onsuccess = () => {
        const subjectCount = subjectRequest.result.length;
        const elem = document.getElementById('stat-subjects');
        if (elem) elem.textContent = subjectCount;
    };

    // Count tasks completed today
    const taskIndex = taskStore.index('userId');
    const taskRequest = taskIndex.getAll(currentUser.id);
    taskRequest.onsuccess = () => {
        const today = new Date().toISOString().split('T')[0];
        const todayTasks = taskRequest.result.filter(t =>
            t.completed && t.createdAt.split('T')[0] === today
        );
        const elem = document.getElementById('stat-completed');
        if (elem) elem.textContent = todayTasks.length;
    };
}

function exportData() {
    if (!currentUser) return;

    const transaction = db.transaction([SUBJECTS_STORE, TASKS_STORE, SCHEDULES_STORE], 'readonly');
    const subjectStore = transaction.objectStore(SUBJECTS_STORE);
    const taskStore = transaction.objectStore(TASKS_STORE);
    const scheduleStore = transaction.objectStore(SCHEDULES_STORE);

    const data = {
        user: currentUser,
        subjects: [],
        tasks: [],
        schedules: [],
        exportDate: new Date().toISOString()
    };

    const subjectIndex = subjectStore.index('userId');
    const subjectRequest = subjectIndex.getAll(currentUser.id);
    subjectRequest.onsuccess = () => {
        data.subjects = subjectRequest.result;

        const taskIndex = taskStore.index('userId');
        const taskRequest = taskIndex.getAll(currentUser.id);
        taskRequest.onsuccess = () => {
            data.tasks = taskRequest.result;

            const scheduleIndex = scheduleStore.index('userId');
            const scheduleRequest = scheduleIndex.getAll(currentUser.id);
            scheduleRequest.onsuccess = () => {
                data.schedules = scheduleRequest.result;

                const dataStr = JSON.stringify(data, null, 2);
                const dataBlob = new Blob([dataStr], { type: 'application/json' });
                const url = URL.createObjectURL(dataBlob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `studymate-export-${new Date().toISOString().split('T')[0]}.json`;
                link.click();
                URL.revokeObjectURL(url);
            };
        };
    };
}

function deleteAllData() {
    if (confirm('Are you absolutely sure? This will delete all your data permanently!')) {
        const transaction = db.transaction([SUBJECTS_STORE, TASKS_STORE, SCHEDULES_STORE], 'readwrite');
        const subjectStore = transaction.objectStore(SUBJECTS_STORE);
        const taskStore = transaction.objectStore(TASKS_STORE);
        const scheduleStore = transaction.objectStore(SCHEDULES_STORE);

        const subjectIndex = subjectStore.index('userId');
        const taskIndex = taskStore.index('userId');
        const scheduleIndex = scheduleStore.index('userId');

        subjectIndex.openCursor(IDBKeyRange.only(currentUser.id)).onsuccess = (event) => {
            const cursor = event.target.result;
            if (cursor) {
                subjectStore.delete(cursor.primaryKey);
                cursor.continue();
            }
        };

        taskIndex.openCursor(IDBKeyRange.only(currentUser.id)).onsuccess = (event) => {
            const cursor = event.target.result;
            if (cursor) {
                taskStore.delete(cursor.primaryKey);
                cursor.continue();
            }
        };

        scheduleIndex.openCursor(IDBKeyRange.only(currentUser.id)).onsuccess = (event) => {
            const cursor = event.target.result;
            if (cursor) {
                scheduleStore.delete(cursor.primaryKey);
                cursor.continue();
            }
        };

        transaction.oncomplete = () => {
            alert('All data has been deleted!');
            window.location.href = 'dashboard.html';
        };
    }
}

// Respond to ESC key to close modals
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        document.querySelectorAll('.modal').forEach(m => m.classList.add('hidden'));
    }
});

// Close modal when clicking outside
document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal')) {
        e.target.classList.add('hidden');
    }
});
