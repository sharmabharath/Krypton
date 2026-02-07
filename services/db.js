const fs = require('fs');
const path = require('path');
const moment = require('moment');

const DB_FILE = path.join(__dirname, '../db.json');

const DEFAULT_DATA = {
    user: { weight: 82.8, target: 70, streak_smoking: 0 },
    nutrition: { daily_cals: 0, daily_protein: 0, log: [] },
    whoop: { recovery: 0, hrv: 0, sleep: 0 },
    career: { java_day: 0, applications: 0, study_hours: 0 }
};

// Ensure DB exists
if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DATA, null, 2));
}

const db = {
    read: () => {
        try {
            return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
        } catch (error) {
            console.error("DB Read Error:", error);
            return DEFAULT_DATA;
        }
    },

    write: (data) => {
        try {
            fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
        } catch (error) {
            console.error("DB Write Error:", error);
        }
    },

    updateSection: (section, data) => {
        const currentData = db.read();
        if (currentData[section]) {
            currentData[section] = { ...currentData[section], ...data };
            db.write(currentData);
            return currentData;
        }
        return null;
    },

    addLog: (section, item) => {
        const currentData = db.read();
        if (currentData[section] && Array.isArray(currentData[section].log)) {
            // Add timestamp if not present
            if (!item.time) item.time = moment().format();

            currentData[section].log.push(item);

            // Recalculate totals if it's nutrition
            if (section === 'nutrition') {
                if (item.cals) currentData.nutrition.daily_cals += parseInt(item.cals);
                if (item.protein) currentData.nutrition.daily_protein += parseInt(item.protein);
            }

            db.write(currentData);
            return currentData;
        }
        return null;
    }
};

module.exports = db;
