// ===== Sample Data Generator for Demo =====
// This adds realistic sample data to the database on first use

function addSampleData() {
    if (!currentUser || !db) {
        console.log('Database not ready for sample data');
        return;
    }

    // Check if data already exists
    const tx = db.transaction([SUBJECTS_STORE, TASKS_STORE, SCHEDULES_STORE], 'readonly');
    const subjectsReq = tx.objectStore(SUBJECTS_STORE).index('userId').getAll(currentUser.id);

    subjectsReq.onsuccess = () => {
        if (subjectsReq.result.length > 0) {
            console.log('Sample data already exists');
            return;
        }

        // Add sample subjects
        const sampleSubjects = [
            { userId: currentUser.id, name: 'Mathematics', difficulty: 'hard', description: 'Algebra, Geometry, and Calculus', progress: 65 },
            { userId: currentUser.id, name: 'Physics', difficulty: 'hard', description: 'Mechanics, Thermodynamics, and Electricity', progress: 52 },
            { userId: currentUser.id, name: 'Chemistry', difficulty: 'medium', description: 'Organic and Inorganic Chemistry', progress: 70 },
            { userId: currentUser.id, name: 'English', difficulty: 'easy', description: 'Literature and Writing Skills', progress: 85 },
            { userId: currentUser.id, name: 'History', difficulty: 'medium', description: 'World History and Ancient Civilizations', progress: 75 },
            { userId: currentUser.id, name: 'Biology', difficulty: 'medium', description: 'Cell Biology and Genetics', progress: 60 }
        ];

        const tx2 = db.transaction([SUBJECTS_STORE, TASKS_STORE, SCHEDULES_STORE], 'readwrite');
        const subjectsStore = tx2.objectStore(SUBJECTS_STORE);

        sampleSubjects.forEach(subject => {
            subjectsStore.add(subject);
        });

        // Add sample tasks
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);
        const nextWeek = new Date(today);
        nextWeek.setDate(nextWeek.getDate() + 7);

        const sampleTasks = [
            {
                userId: currentUser.id,
                title: 'Complete Calculus Chapter 5',
                description: 'Finish all exercises and review derivatives',
                dueDate: today.toISOString().split('T')[0],
                priority: 'high',
                completed: false,
                subjectName: 'Mathematics'
            },
            {
                userId: currentUser.id,
                title: 'Newton\'s Laws Practice Problems',
                description: 'Solve 15 problems on motion and forces',
                dueDate: tomorrow.toISOString().split('T')[0],
                priority: 'high',
                completed: false,
                subjectName: 'Physics'
            },
            {
                userId: currentUser.id,
                title: 'Chemistry Lab Report',
                description: 'Write up the results from acid-base titration',
                dueDate: today.toISOString().split('T')[0],
                priority: 'medium',
                completed: false,
                subjectName: 'Chemistry'
            },
            {
                userId: currentUser.id,
                title: 'Read Shakespeare\'s Hamlet',
                description: 'Complete Acts 2-3 and notes',
                dueDate: nextWeek.toISOString().split('T')[0],
                priority: 'low',
                completed: true,
                subjectName: 'English'
            },
            {
                userId: currentUser.id,
                title: 'Submit History Essay',
                description: 'Essay on the French Revolution',
                dueDate: nextWeek.toISOString().split('T')[0],
                priority: 'high',
                completed: false,
                subjectName: 'History'
            },
            {
                userId: currentUser.id,
                title: 'Mitosis and Meiosis Diagram',
                description: 'Create detailed diagrams of both processes',
                dueDate: tomorrow.toISOString().split('T')[0],
                priority: 'medium',
                completed: true,
                subjectName: 'Biology'
            },
            {
                userId: currentUser.id,
                title: 'Review Quadratic Equations',
                description: 'Practice solving various forms',
                dueDate: today.toISOString().split('T')[0],
                priority: 'medium',
                completed: false,
                subjectName: 'Mathematics'
            },
            {
                userId: currentUser.id,
                title: 'Energy Conservation Problems',
                description: 'Complete worksheet problems 1-20',
                dueDate: tomorrow.toISOString().split('T')[0],
                priority: 'low',
                completed: false,
                subjectName: 'Physics'
            }
        ];

        const tasksStore = tx2.objectStore(TASKS_STORE);
        sampleTasks.forEach(task => {
            tasksStore.add(task);
        });

        // Add sample schedules
        const sampleSchedules = [
            {
                userId: currentUser.id,
                subjectName: 'Mathematics',
                date: today.toISOString().split('T')[0],
                startTime: '09:00',
                duration: 90,
                notes: 'Focus on Calculus derivatives and limits'
            },
            {
                userId: currentUser.id,
                subjectName: 'Physics',
                date: tomorrow.toISOString().split('T')[0],
                startTime: '10:30',
                duration: 60,
                notes: 'Study Newton\'s Laws and kinematics'
            },
            {
                userId: currentUser.id,
                subjectName: 'Chemistry',
                date: today.toISOString().split('T')[0],
                startTime: '14:00',
                duration: 75,
                notes: 'Complete lab report analysis and conclusion'
            },
            {
                userId: currentUser.id,
                subjectName: 'English',
                date: nextWeek.toISOString().split('T')[0],
                startTime: '15:00',
                duration: 120,
                notes: 'Read and analyze Hamlet characters'
            },
            {
                userId: currentUser.id,
                subjectName: 'History',
                date: nextWeek.toISOString().split('T')[0],
                startTime: '11:00',
                duration: 90,
                notes: 'Research French Revolution dates and events'
            },
            {
                userId: currentUser.id,
                subjectName: 'Biology',
                date: tomorrow.toISOString().split('T')[0],
                startTime: '13:00',
                duration: 60,
                notes: 'Study cell division processes with diagrams'
            }
        ];

        const schedulesStore = tx2.objectStore(SCHEDULES_STORE);
        sampleSchedules.forEach(schedule => {
            schedulesStore.add(schedule);
        });

        tx2.oncomplete = () => {
            console.log('✅ Sample data added successfully!');
            // Refresh dashboard
            updateDashboardStats?.();
            loadSubjects?.();
            loadTasks?.('all');
            loadSchedules?.();
            loadTodaysTasks?.();
            loadRecommendations?.();
            loadAnalytics?.();
        };

        tx2.onerror = (e) => {
            console.error('Error adding sample data:', e);
        };
    };
}

// Call this function when user first logs in
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        if (window.currentUser && db && dbReady) {
            console.log('Adding sample data for demo...');
            addSampleData();
        }
    }, 2000);
});
