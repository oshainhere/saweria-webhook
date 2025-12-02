const express = require('express');
const crypto = require('crypto');
const cors = require('cors');
const app = express();

app.use(express.json());
app.use(cors());

// Secret key dari Render environment variable
const SAWERIA_SECRET = process.env.SAWERIA_SECRET || '';

// Storage donations
let donations = [];
let topDonators = {};

// Helper: Log dengan timestamp
function log(message, data = '') {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${message}`, data);
}

// ==================== HEALTH CHECK ====================
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// ==================== HOME PAGE ====================
app.get('/', (req, res) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  
  res.send(`
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Saweria Webhook Server</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          min-height: 100vh;
          padding: 20px;
        }
        .container {
          max-width: 900px;
          margin: 0 auto;
          background: white;
          border-radius: 20px;
          padding: 40px;
          box-shadow: 0 20px 60px rgba(0,0,0,0.3);
        }
        h1 { color: #667eea; margin-bottom: 20px; }
        .status {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background: #10b981;
          color: white;
          padding: 10px 20px;
          border-radius: 25px;
          font-weight: 600;
          margin-bottom: 30px;
        }
        .status::before {
          content: '';
          width: 12px;
          height: 12px;
          background: white;
          border-radius: 50%;
          animation: pulse 2s infinite;
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
        .stats {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
          gap: 20px;
          margin: 30px 0;
        }
        .stat-card {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          padding: 25px;
          border-radius: 15px;
          text-align: center;
        }
        .stat-number {
          font-size: 2.5em;
          font-weight: bold;
          margin: 10px 0;
        }
        .stat-label {
          font-size: 0.85em;
          opacity: 0.9;
          text-transform: uppercase;
        }
        .section {
          margin: 40px 0;
        }
        .section-title {
          color: #333;
          font-size: 1.5em;
          margin-bottom: 20px;
          padding-bottom: 10px;
          border-bottom: 3px solid #667eea;
        }
        .endpoint {
          background: #f7fafc;
          border-left: 4px solid #667eea;
          padding: 15px;
          margin: 10px 0;
          border-radius: 8px;
          font-family: monospace;
          font-size: 0.9em;
        }
        .code-box {
          background: #1e293b;
          color: #e2e8f0;
          padding: 15px;
          border-radius: 10px;
          font-family: monospace;
          font-size: 0.9em;
          overflow-x: auto;
          margin: 10px 0;
          position: relative;
        }
        .copy-btn {
          position: absolute;
          top: 10px;
          right: 10px;
          background: #667eea;
          color: white;
          border: none;
          padding: 5px 12px;
          border-radius: 5px;
          cursor: pointer;
          font-size: 0.85em;
        }
        .copy-btn:hover { background: #5568d3; }
        button {
          background: #667eea;
          color: white;
          border: none;
          padding: 12px 24px;
          border-radius: 8px;
          cursor: pointer;
          font-weight: 600;
          margin: 5px;
          transition: all 0.3s;
        }
        button:hover {
          background: #5568d3;
          transform: translateY(-2px);
        }
        button.danger { background: #ef4444; }
        button.danger:hover { background: #dc2626; }
        #response {
          background: #1e293b;
          color: #e2e8f0;
          padding: 15px;
          border-radius: 10px;
          margin-top: 15px;
          font-family: monospace;
          font-size: 0.85em;
          white-space: pre-wrap;
          display: none;
        }
        #response.show { display: block; }
        .info-box {
          background: #dbeafe;
          border-left: 4px solid #3b82f6;
          padding: 15px;
          border-radius: 8px;
          margin: 20px 0;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <h1>🎉 Saweria Webhook Server</h1>
        <div class="status">SERVER ONLINE</div>
        
        <div class="stats">
          <div class="stat-card">
            <div class="stat-label">Donations</div>
            <div class="stat-number">${donations.length}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Donators</div>
            <div class="stat-number">${Object.keys(topDonators).length}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Uptime</div>
            <div class="stat-number">${Math.floor(process.uptime() / 60)}m</div>
          </div>
        </div>

        <div class="section">
          <h2 class="section-title">📡 Endpoints</h2>
          <div class="endpoint">POST /webhook - Saweria webhook receiver</div>
          <div class="endpoint">GET /top-donators?limit=20 - Leaderboard</div>
          <div class="endpoint">GET /latest-donations - Latest 10 donations</div>
          <div class="endpoint">POST /test-donation - Create test</div>
          <div class="endpoint">POST /clear-data - Clear all</div>
        </div>

        <div class="section">
          <h2 class="section-title">🔧 Setup</h2>
          <p><strong>1. Saweria Webhook URL:</strong></p>
          <div class="code-box">
            ${baseUrl}/webhook
            <button class="copy-btn" onclick="copyText('${baseUrl}/webhook')">Copy</button>
          </div>
          
          <p><strong>2. Roblox DonationManager URL:</strong></p>
          <div class="code-box">
            ${baseUrl}
            <button class="copy-btn" onclick="copyText('${baseUrl}')">Copy</button>
          </div>
        </div>

        <div class="section">
          <h2 class="section-title">🧪 Test Controls</h2>
          <button onclick="testDonation()">🎁 Create Test Donation</button>
          <button onclick="getLatest()">📋 Get Latest</button>
          <button onclick="getTop()">🏆 Get Top</button>
          <button class="danger" onclick="clearData()">🗑️ Clear Data</button>
          <button onclick="location.reload()">🔄 Refresh</button>
          <div id="response"></div>
        </div>

        <div class="info-box">
          <strong>✅ Ready!</strong> Server siap menerima webhook dari Saweria dan requests dari Roblox.
        </div>
      </div>

      <script>
        function copyText(text) {
          navigator.clipboard.writeText(text).then(() => alert('✅ Copied!'));
        }
        function showResponse(text) {
          const el = document.getElementById('response');
          el.textContent = text;
          el.classList.add('show');
        }
        async function testDonation() {
          showResponse('Creating...');
          try {
            const res = await fetch('/test-donation', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                donor_name: 'TestUser' + Math.floor(Math.random() * 1000),
                amount: Math.floor(Math.random() * 50000) + 10000
              })
            });
            const data = await res.json();
            showResponse('✅ Created!\\n' + JSON.stringify(data, null, 2));
            setTimeout(() => location.reload(), 2000);
          } catch (err) {
            showResponse('❌ Error: ' + err.message);
          }
        }
        async function getLatest() {
          showResponse('Fetching...');
          try {
            const res = await fetch('/latest-donations');
            const data = await res.json();
            showResponse(JSON.stringify(data, null, 2));
          } catch (err) {
            showResponse('❌ Error: ' + err.message);
          }
        }
        async function getTop() {
          showResponse('Fetching...');
          try {
            const res = await fetch('/top-donators?limit=10');
            const data = await res.json();
            showResponse(JSON.stringify(data, null, 2));
          } catch (err) {
            showResponse('❌ Error: ' + err.message);
          }
        }
        async function clearData() {
          if (!confirm('Clear all data?')) return;
          showResponse('Clearing...');
          try {
            await fetch('/clear-data', { method: 'POST' });
            showResponse('✅ Cleared!');
            setTimeout(() => location.reload(), 1500);
          } catch (err) {
            showResponse('❌ Error: ' + err.message);
          }
        }
      </script>
    </body>
    </html>
  `);
});

// ==================== SAWERIA WEBHOOK ====================
app.post('/webhook', (req, res) => {
  try {
    log('📨 Webhook received');
    
    const sig = req.headers['x-saweria-sig'];
    
    // Verify signature
    if (SAWERIA_SECRET && SAWERIA_SECRET !== '') {
      const computedSig = crypto.createHmac('sha256', SAWERIA_SECRET)
        .update(JSON.stringify(req.body))
        .digest('hex');
      
      if (sig && sig !== computedSig) {
        log('❌ Invalid signature');
        return res.status(401).json({ success: false, error: 'Invalid signature' });
      }
      log('✅ Signature verified');
    }

    const donation = req.body;
    
    const donationData = {
      id: donation.id || 'donation-' + Date.now(),
      donor_name: donation.donor_name || 'Anonymous',
      amount: donation.amount_raw || donation.amount || 0,
      message: donation.message || '',
      timestamp: new Date().toISOString(),
      created_at: donation.created_at || new Date().toISOString()
    };

    donations.push(donationData);
    log('✅ Donation saved:', donationData);

    const username = donationData.donor_name;
    topDonators[username] = (topDonators[username] || 0) + donationData.amount;

    if (donations.length > 100) {
      donations = donations.slice(-100);
    }

    res.json({ success: true, message: 'Donation received', donation: donationData });
  } catch (error) {
    log('❌ Error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== LATEST DONATIONS ====================
app.get('/latest-donations', (req, res) => {
  try {
    const latest = donations.slice(-10).reverse();
    log(`📋 Sent ${latest.length} latest donations`);
    res.json({ success: true, donations: latest, count: latest.length });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== TOP DONATORS ====================
app.get('/top-donators', (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    
    const sorted = Object.entries(topDonators)
      .map(([username, amount]) => ({ username, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, limit)
      .map((donator, index) => ({
        rank: index + 1,
        username: donator.username,
        amount: donator.amount,
        imageId: 'rbxasset://textures/ui/GuiImagePlaceholder.png'
      }));

    log(`🏆 Sent top ${sorted.length} donators`);
    res.json({ success: true, donators: sorted, count: sorted.length });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== TEST DONATION ====================
app.post('/test-donation', (req, res) => {
  try {
    const { donor_name, amount } = req.body;
    
    const testDonation = {
      id: 'test-' + Date.now(),
      donor_name: donor_name || 'TestUser' + Math.floor(Math.random() * 1000),
      amount: amount || Math.floor(Math.random() * 50000) + 10000,
      message: 'Test donation',
      timestamp: new Date().toISOString(),
      created_at: new Date().toISOString()
    };

    donations.push(testDonation);
    topDonators[testDonation.donor_name] = 
      (topDonators[testDonation.donor_name] || 0) + testDonation.amount;

    log('🧪 Test donation created:', testDonation);
    res.json({ success: true, donation: testDonation });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== CLEAR DATA ====================
app.post('/clear-data', (req, res) => {
  try {
    const prevCount = donations.length;
    donations = [];
    topDonators = {};
    log(`🗑️ Cleared ${prevCount} donations`);
    res.json({ success: true, message: `Cleared ${prevCount} donations` });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==================== START SERVER ====================
const PORT = process.env.PORT || 10000;
app.listen(PORT, '0.0.0.0', () => {
  log('🚀 Server started');
  log(`📍 Port: ${PORT}`);
  log(`💾 Donations: ${donations.length}, Donators: ${Object.keys(topDonators).length}`);
  log(`🔑 Secret: ${SAWERIA_SECRET ? 'SET ✅' : 'NOT SET ⚠️'}`);
});