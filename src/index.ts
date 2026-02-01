export interface Env {
  DB: D1Database;
  AI: any;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    if (url.pathname === '/' && request.method === 'GET') {
      return new Response(getHTML(), {
        headers: { ...corsHeaders, 'Content-Type': 'text/html' },
      });
    }

    if (url.pathname === '/api/feedback' && request.method === 'POST') {
      try {
        const body = await request.json() as { source: string; content: string };
        
		const aiResponse = await env.AI.run('@cf/meta/llama-3-8b-instruct', {
          messages: [{
            role: 'user',
            content: `Analyse this feedback and respond with ONLY a JSON object (no other text): {"sentiment": "positive/negative/neutral", "category": "bug/feature/ux/performance", "urgency": "low/medium/high"}. Feedback: ${body.content}`
          }]
        });

		let sentiment = 'neutral', category = 'general', urgency = 'medium';
        try {
          const text = aiResponse.response || JSON.stringify(aiResponse);
          const cleaned = text.replace(/```json|```/g, '').trim();
          const parsed = JSON.parse(cleaned);
          sentiment = parsed.sentiment || 'neutral';
          category = parsed.category || 'general';
          urgency = parsed.urgency || 'medium';
        } catch (e) {
          console.error('AI parsing error:', e);
        }

        await env.DB.prepare(
          'INSERT INTO feedback (source, content, sentiment, category, urgency) VALUES (?, ?, ?, ?, ?)'
        ).bind(body.source, body.content, sentiment, category, urgency).run();

        return new Response(JSON.stringify({ 
          success: true, 
          sentiment, 
          category, 
          urgency 
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      } catch (error: any) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    if (url.pathname === '/api/analytics' && request.method === 'GET') {
      try {
        const { results: allFeedback } = await env.DB.prepare(
          'SELECT * FROM feedback ORDER BY created_at DESC'
        ).all();

        const sentimentCounts = { positive: 0, negative: 0, neutral: 0 };
        const categoryCounts: Record<string, number> = {};
        const urgencyCounts = { low: 0, medium: 0, high: 0 };

        allFeedback?.forEach((f: any) => {
          sentimentCounts[f.sentiment as keyof typeof sentimentCounts]++;
          categoryCounts[f.category] = (categoryCounts[f.category] || 0) + 1;
          urgencyCounts[f.urgency as keyof typeof urgencyCounts]++;
        });

        return new Response(JSON.stringify({
          sentiment: Object.entries(sentimentCounts).map(([k, v]) => ({ sentiment: k, count: v })),
          category: Object.entries(categoryCounts).map(([k, v]) => ({ category: k, count: v })),
          urgency: Object.entries(urgencyCounts).map(([k, v]) => ({ urgency: k, count: v })),
          recent: allFeedback?.slice(0, 10) || [],
          total: allFeedback?.length || 0
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      } catch (error: any) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    return new Response('Not Found', { status: 404 });
  },
};

function getHTML() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Feedback Analyser - Cloudflare PM Assignment</title>
  <style>
    * { 
      margin: 0; 
      padding: 0; 
      box-sizing: border-box; 
    }
    
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      min-height: 100vh;
      padding: 20px;
    }
    
    .container { 
      max-width: 1200px; 
      margin: 0 auto; 
    }
    
    h1 { 
      color: white; 
      text-align: center; 
      margin-bottom: 10px; 
      font-size: 2.5em; 
    }
    
    .subtitle {
      color: rgba(255,255,255,0.9);
      text-align: center;
      margin-bottom: 30px;
      font-size: 1.1em;
    }
    
    .card {
      background: white;
      border-radius: 12px;
      padding: 25px;
      margin-bottom: 20px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.2);
    }
    
    .card h2 {
      margin-bottom: 20px;
      color: #333;
      font-size: 1.5em;
    }
    
    .input-section { 
      display: grid; 
      gap: 15px; 
    }
    
    input, textarea, select, button {
      width: 100%;
      padding: 12px;
      border: 2px solid #e0e0e0;
      border-radius: 8px;
      font-size: 16px;
      font-family: inherit;
    }
    
    textarea { 
      min-height: 100px; 
      resize: vertical; 
    }
    
    button {
      background: #667eea;
      color: white;
      border: none;
      cursor: pointer;
      font-weight: 600;
      transition: all 0.3s;
    }
    
    button:hover { 
      background: #5568d3; 
      transform: translateY(-2px);
      box-shadow: 0 5px 15px rgba(102, 126, 234, 0.4);
    }
    
    button:active {
      transform: translateY(0);
    }
    
    button:disabled {
      background: #ccc;
      cursor: not-allowed;
      transform: none;
    }
    
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 20px;
      margin-bottom: 20px;
    }
    
    .stat-card {
      background: white;
	  color: #333;
	  padding: 20px;
	  border-radius: 12px;
	  text-align: center;
	  box-shadow: 0 4px 6px rgba(0,0,0,0.1);
    }
    
    .stat-card h3 { 
      font-size: 0.9em; 
      margin-bottom: 10px; 
      opacity: 0.9;
      text-transform: uppercase;
      letter-spacing: 1px;
    }
    
    .stat-card .value { 
      font-size: 2.5em; 
      font-weight: bold; 
    }
    
    .feedback-list { 
      max-height: 500px; 
      overflow-y: auto; 
    }
    
    .feedback-item {
      padding: 15px;
      border-left: 4px solid #667eea;
      background: #f8f9fa;
      margin-bottom: 10px;
      border-radius: 4px;
      transition: all 0.2s;
    }
    
    .feedback-item:hover {
      background: #e9ecef;
      transform: translateX(5px);
    }
    
    .badge {
      display: inline-block;
      padding: 4px 8px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 600;
      margin-right: 8px;
      text-transform: uppercase;
    }
    
    .positive { background: #d4edda; color: #155724; }
    .negative { background: #f8d7da; color: #721c24; }
    .neutral { background: #d1ecf1; color: #0c5460; }
    .high { background: #f8d7da; color: #721c24; }
    .medium { background: #fff3cd; color: #856404; }
    .low { background: #d4edda; color: #155724; }
    
    .loading {
      text-align: center;
      padding: 40px;
      color: #666;
    }
    
    .empty-state {
      text-align: center;
      padding: 40px;
      color: #999;
    }
    
    @media (max-width: 768px) {
      h1 { font-size: 2em; }
      .stats { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>Feedback Analyser</h1>
    <p class="subtitle">AI-Powered Feedback Aggregation & Analysis</p>
    
    <div class="card">
      <h2>Submit New Feedback</h2>
      <div class="input-section">
        <select id="source">
          <option value="support">Support Ticket</option>
          <option value="discord">Discord</option>
          <option value="github">GitHub Issues</option>
          <option value="twitter">Twitter/X</option>
          <option value="email">Email</option>
          <option value="forum">Community Forum</option>
        </select>
        <textarea id="content" placeholder="Enter feedback content here..."></textarea>
        <button id="submitBtn" onclick="submitFeedback()">Analyse & Submit</button>
      </div>
    </div>

    <div id="analytics"></div>
  </div>

  <script>
    let isSubmitting = false;

    async function submitFeedback() {
      if (isSubmitting) return;
      
      const source = document.getElementById('source').value;
      const content = document.getElementById('content').value;
      const submitBtn = document.getElementById('submitBtn');
      
      if (!content.trim()) {
        alert('Please enter feedback content');
        return;
      }

      isSubmitting = true;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Analysing...';

      try {
        const response = await fetch('/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source, content })
        });
        
        const data = await response.json();
        
        if (response.ok) {
          document.getElementById('content').value = '';
          alert(\`Feedback submitted!\\n\\nSentiment: \${data.sentiment}\\nCategory: \${data.category}\\nUrgency: \${data.urgency}\`);
          loadAnalytics();
        } else {
          alert('Error: ' + (data.error || 'Failed to submit feedback'));
        }
      } catch (error) {
        console.error('Submission error:', error);
        alert('Error submitting feedback. Please try again.');
      } finally {
        isSubmitting = false;
        submitBtn.disabled = false;
        submitBtn.textContent = 'Analyse & Submit';
      }
    }

    async function loadAnalytics() {
      const analyticsDiv = document.getElementById('analytics');
      analyticsDiv.innerHTML = '<div class="card"><div class="loading">Loading analytics...</div></div>';

      try {
        const response = await fetch('/api/analytics');
        const data = await response.json();
        
        if (!data.total || data.total === 0) {
          analyticsDiv.innerHTML = '<div class="card"><div class="empty-state">No feedback yet. Submit some feedback to see analytics!</div></div>';
          return;
        }

        let html = '<div class="stats">';
        
        html += \`
          <div class="stat-card">
            <h3>Total Feedback</h3>
            <div class="value">\${data.total}</div>
          </div>
        \`;
        
        const sentimentMap = { positive: 0, negative: 0, neutral: 0 };
        data.sentiment.forEach(s => sentimentMap[s.sentiment] = s.count);
        
        html += \`
          <div class="stat-card">
            <h3>Positive</h3>
            <div class="value">\${sentimentMap.positive}</div>
          </div>
          <div class="stat-card">
            <h3>Neutral</h3>
            <div class="value">\${sentimentMap.neutral}</div>
          </div>
          <div class="stat-card">
            <h3>Negative</h3>
            <div class="value">\${sentimentMap.negative}</div>
          </div>
        \`;
        
        html += '</div>';
        
        html += '<div class="card"><h2>Feedback by Category</h2><div class="stats">';
        data.category.forEach(c => {
          html += \`
            <div class="stat-card">
              <h3>\${c.category}</h3>
              <div class="value">\${c.count}</div>
            </div>
          \`;
        });
        html += '</div></div>';
        
        html += '<div class="card"><h2>Recent Feedback</h2><div class="feedback-list">';
        data.recent.forEach(f => {
          html += \`
            <div class="feedback-item">
              <div>
                <span class="badge \${f.sentiment}">\${f.sentiment}</span>
                <span class="badge">\${f.category}</span>
                <span class="badge \${f.urgency}">\${f.urgency}</span>
                <strong>[\${f.source}]</strong>
              </div>
              <p style="margin-top: 8px;">\${f.content}</p>
              <small style="color: #666; margin-top: 5px; display: block;">\${new Date(f.created_at).toLocaleString()}</small>
            </div>
          \`;
        });
        html += '</div></div>';
        
        analyticsDiv.innerHTML = html;
      } catch (error) {
        console.error('Error loading analytics:', error);
        analyticsDiv.innerHTML = '<div class="card"><div class="empty-state">Error loading analytics. Please refresh.</div></div>';
      }
    }

    loadAnalytics();
    
    setInterval(loadAnalytics, 15000);
  </script>
</body>
</html>`;
}