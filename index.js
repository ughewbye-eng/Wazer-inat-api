const express = require('express');
const { TelegramClient } = require('telegram');
const { StringSession } = require('telegram/sessions');
const fs = require('fs');

const app = express();
app.use(express.json());

const sessionFile = './session.txt';
let client = null;

function saveSession(sessionStr) {
    fs.writeFileSync(sessionFile, sessionStr);
}

function loadSession() {
    try {
        if (fs.existsSync(sessionFile)) {
            return fs.readFileSync(sessionFile, 'utf-8');
        }
    } catch(e) {}
    return '';
}

async function createClient() {
    const session = new StringSession(loadSession());
    const newClient = new TelegramClient(session, 2040, 'b18441a1ff607e10a989891a5462e627', {
        connectionRetries: 999,
        retryDelay: 1,
        floodSleepThreshold: 0
    });
    await newClient.connect();
    return newClient;
}

async function getClient() {
    if (client && client.connected) return client;
    if (client) {
        try { await client.disconnect(); } catch(e) {}
    }
    client = await createClient();
    return client;
}

app.post('/send', async (req, res) => {
    const { phone, code, message, to } = req.body;
    
    try {
        const currentClient = await getClient();
        const isAuth = await currentClient.checkAuthorization();
        
        if (!isAuth && phone && code) {
            await currentClient.start({
                phoneNumber: phone,
                phoneCode: async () => code
            });
            saveSession(currentClient.session.save());
            return res.json({ ok: true, msg: 'Giris tamam, tekrar dene' });
        }
        
        if (!isAuth) {
            return res.status(401).json({ ok: false, error: 'phone ve code gerekli' });
        }
        
        let hedef = to;
        if (!hedef) {
            const me = await currentClient.getMe();
            hedef = me.id;
        }
        
        await currentClient.sendMessage(hedef, { message: message });
        res.json({ ok: true, sent: message, to: hedef });
        
    } catch(e) {
        client = null;
        res.json({ ok: false, error: e.message });
    }
});

app.get('/health', (req, res) => {
    res.json({ ok: true, running: true });
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`API ${PORT} calisiyor`);
});