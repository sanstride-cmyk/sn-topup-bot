const express = require('express');
const axios = require('axios');
const app = express();
app.use(express.json());

// 1. PASTE YOUR TOKEN HERE
const IG_TOKEN = "EAAQgYtNBtqQBTYMWnrUe6VAg1miswSZAsImtrzcGHI1HtIv0KOL5OXZAKDBQf0pTsBmZCl7SKhl83vVksOtVWFjZAKFz80RwERhXfGP0LduMhlFAWJLCQpZBhZCiXQhyvCDGG5HfiyYFzKgxjyS6zZBwXkhlgIZCDMCh3gGGAcDJ3sID7cPQJpLkJWzUszXHa7o4luXfCRjdBP58PNPCEYSgTQ3ZBZCwAE3xegvVqbxsdbnWMfEAUHAnzhZAAZDZD";
const VERIFY_TOKEN = "sn_topup_123";

const sessions = {};

const PACKS = {
  '60_UC': { name: '60 UC', amount: 73 },
  '325_UC': { name: '325 UC', amount: 365 },
  '660_UC': { name: '660 UC', amount: 720 }
};

// Meta Webhook Verification
app.get('/api/ig-webhook', (req, res) => {
  if (req.query['hub.verify_token'] === VERIFY_TOKEN) {
    console.log('✅ Webhook verified by Meta!');
    return res.status(200).send(req.query['hub.challenge']);
  }
  return res.sendStatus(403);
});

// Receive DMs from Instagram
app.post('/api/ig-webhook', async (req, res) => {
  res.sendStatus(200);

  const messaging = req.body.entry?.[0]?.messaging?.[0];
  if (!messaging || !messaging.message || messaging.message.is_echo) return;

  const senderId = messaging.sender.id;
  const text = messaging.message.text?.trim();
  const payload = messaging.message.quick_reply?.payload;

  if (!sessions[senderId]) sessions[senderId] = { step: 'IDLE' };
  const userState = sessions[senderId];

  // Step A: User says "UC" or "Hi"
  if (text?.toLowerCase().includes('uc') || text?.toLowerCase() === 'hi') {
    userState.step = 'AWAITING_UID';
    await sendDM(senderId, {
      text: '🎮 Welcome to Sn.Topup! Paste your 10-digit BGMI Player UID below:'
    });
  }
  // Step B: User sends UID
  else if (userState.step === 'AWAITING_UID') {
    if (!/^\d{8,12}$/.test(text)) {
      return sendDM(senderId, { text: '❌ Invalid UID. Send numbers only (e.g., 5198237412):' });
    }
    userState.uid = text;
    userState.step = 'AWAITING_PACK';

    await sendDM(senderId, {
      text: `✅ UID: ${text}\nSelect your UC pack:`,
      quick_replies: [
        { content_type: 'text', title: '60 UC - ₹73', payload: '60_UC' },
        { content_type: 'text', title: '325 UC - ₹365', payload: '325_UC' },
        { content_type: 'text', title: '660 UC - ₹720', payload: '660_UC' }
      ]
    });
  }
  // Step C: User taps a Pack
  else if (userState.step === 'AWAITING_PACK' && payload && PACKS[payload]) {
    const pack = PACKS[payload];
    const orderId = 'ORD' + Date.now();
    userState.step = 'IDLE';

    await sendDM(senderId, {
      text: `🧾 Order #${orderId}\nUID: ${userState.uid}\nPack: ${pack.name} (₹${pack.amount})\n\nPay here to get UC:\nhttps://yourwebsite.com{orderId}`
    });
  }
});

async function sendDM(recipientId, messageObj) {
  try {
    await axios.post(
      'https://instagram.com',
      { recipient: { id: recipientId }, message: messageObj },
      { headers: { Authorization: `Bearer ${IG_TOKEN}` } }
    );
  } catch (err) {
    console.error('DM Error:', err.response?.data || err.message);
  }
}

app.listen(3000, () => console.log('🚀 Bot server running on port 3000'));
