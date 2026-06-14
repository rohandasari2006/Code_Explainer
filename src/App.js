import { useState, useRef, useEffect } from "react";

const MODES = [
  { id: "explain",    label: "Explain",     icon: "◎", prompt: "Explain this code in simple plain English for a beginner. Break it down step by step." },
  { id: "improve",   label: "Improve",     icon: "⬆", prompt: "Suggest specific improvements for readability, efficiency and best practices." },
  { id: "complexity",label: "Complexity",  icon: "⧖", prompt: "Analyze the time and space complexity of this code and explain your reasoning clearly." },
  { id: "bugs",      label: "Find Bugs",   icon: "⚡", prompt: "Find any bugs, edge cases, or logical errors in this code and explain them." },
  { id: "output",    label: "Pure Output", icon: "▶", prompt: "Run this code mentally and show ONLY the exact output it would print. No explanation, no extra text, just the raw output as it would appear in a terminal.", pure: true },
  { id: "info",      label: "Code Info",   icon: "i", prompt: "Analyze this code and return a short info card. Reply with exactly these fields each on its own line - Language: then Purpose: then Functions/Methods: then Lines of Code: then Complexity: then Libraries/Imports: then Input: then Output: - one short value per field only, no extra explanation.", info: true },
];

const LANGS = ["Auto","JavaScript","Python","C++","Java","C","TypeScript","Go","Rust","PHP","Ruby","Swift","Kotlin"];

const KEYWORDS = {
  js:   /\b(const|let|var|function|return|if|else|for|while|class|import|export|default|async|await|new|this|typeof|null|undefined|true|false)\b/g,
  py:   /\b(def|return|if|else|elif|for|while|class|import|from|as|True|False|None|and|or|not|in|is|lambda|pass|break|continue|with|try|except|finally|yield)\b/g,
  cpp:  /\b(int|float|double|char|bool|void|return|if|else|for|while|class|struct|include|using|namespace|new|delete|public|private|protected|const|auto|true|false|nullptr)\b/g,
  java: /\b(public|private|protected|class|interface|extends|implements|return|if|else|for|while|new|this|super|static|final|void|int|float|double|boolean|char|true|false|null|import|package)\b/g,
};

function highlight(code, lang) {
  const escaped = code.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  const l = lang.toLowerCase();
  let kw = l.includes("python") ? KEYWORDS.py : l.includes("c++") || l.includes("cpp") ? KEYWORDS.cpp : l.includes("java") && !l.includes("script") ? KEYWORDS.java : KEYWORDS.js;
  let result = escaped
    .replace(/(\/\/[^\n]*|#[^\n]*)/g, '<span class="c-comment">$1</span>')
    .replace(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)/g, '<span class="c-string">$1</span>');
  result = result.replace(kw, '<span class="c-kw">$1</span>');
  result = result.replace(/\b(\d+\.?\d*)\b/g, '<span class="c-num">$1</span>');
  return result;
}

export default function App() {
  const [code, setCode]       = useState("");
  const [mode, setMode]       = useState("explain");
  const [lang, setLang]       = useState("Auto");
  const [output, setOutput]   = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");
  const [copied, setCopied]   = useState(false);
  const [dark, setDark]       = useState(true);
  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [tab, setTab]         = useState("editor"); // editor | history
  const textareaRef = useRef(null);
  const fileRef = useRef(null);

  const selectedMode = MODES.find(m => m.id === mode);

  async function handleAnalyze() {
    if (!code.trim()) return;
    setLoading(true);
    setOutput("");
    setError("");

    const langNote = lang !== "Auto" ? `The code is written in ${lang}.` : "";
    const prompt = `${selectedMode.prompt}\n\n${langNote}\n\nCode:\n\`\`\`\n${code}\n\`\`\``;

    try {
      const response = await fetch("http://localhost:3001/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          system: "You are a patient coding tutor for B.Tech 2nd year students. Explain clearly in plain text only. No markdown symbols like ** or ## or bullet dashes.",
        }),
      });
      const data = await response.json();
      if (data.error) {
        setError(data.error);
      } else {
        setOutput(data.result);
        const entry = {
          id: Date.now(),
          code: code.slice(0, 80) + (code.length > 80 ? "..." : ""),
          mode: selectedMode.label,
          icon: selectedMode.icon,
          result: data.result,
          lang,
          time: new Date().toLocaleTimeString(),
        };
        setHistory(h => [entry, ...h].slice(0, 20));
      }
    } catch {
      setError("Cannot connect to backend. Open a terminal and run: node server.js");
    } finally {
      setLoading(false);
    }
  }

  function handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    const ext = file.name.split(".").pop().toLowerCase();
    const langMap = { js:"JavaScript", ts:"TypeScript", py:"Python", cpp:"C++", java:"Java", c:"C", go:"Go", rs:"Rust", rb:"Ruby", php:"PHP", swift:"Swift", kt:"Kotlin" };
    if (langMap[ext]) setLang(langMap[ext]);
    const reader = new FileReader();
    reader.onload = ev => setCode(ev.target.result);
    reader.readAsText(file);
  }

  function handleDrop(e) {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (!file) return;
    const ext = file.name.split(".").pop().toLowerCase();
    const langMap = { js:"JavaScript", ts:"TypeScript", py:"Python", cpp:"C++", java:"Java", c:"C", go:"Go", rs:"Rust" };
    if (langMap[ext]) setLang(langMap[ext]);
    const reader = new FileReader();
    reader.onload = ev => setCode(ev.target.result);
    reader.readAsText(file);
  }

  function exportTXT() {
    if (!output) return;
    const blob = new Blob([`Mode: ${selectedMode.label}\nLanguage: ${lang}\n\n--- CODE ---\n${code}\n\n--- ANALYSIS ---\n${output}`], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `code-analysis-${Date.now()}.txt`;
    a.click();
  }

  function exportPDF() {
    if (!output) return;
    const win = window.open("", "_blank");
    win.document.write(`
      <html><head><title>Code Analysis</title>
      <style>
        body { font-family: monospace; padding: 2rem; font-size: 13px; line-height: 1.8; color: #1a1a1a; }
        h2 { font-size: 18px; margin-bottom: 0.5rem; }
        .meta { color: #666; font-size: 12px; margin-bottom: 1.5rem; }
        .section { font-weight: bold; margin: 1.5rem 0 0.5rem; text-transform: uppercase; font-size: 11px; letter-spacing: 0.1em; color: #444; }
        pre { background: #f5f5f5; padding: 1rem; border-radius: 6px; overflow-x: auto; font-size: 12px; white-space: pre-wrap; }
        .output { white-space: pre-wrap; }
      </style></head><body>
      <h2>Code Analysis Report</h2>
      <div class="meta">Mode: ${selectedMode.label} &nbsp;|&nbsp; Language: ${lang} &nbsp;|&nbsp; ${new Date().toLocaleString()}</div>
      <div class="section">Code</div>
      <pre>${code.replace(/</g,"&lt;").replace(/>/g,"&gt;")}</pre>
      <div class="section">Analysis</div>
      <div class="output">${output.replace(/</g,"&lt;")}</div>
      </body></html>
    `);
    win.document.close();
    setTimeout(() => win.print(), 500);
  }

  function handleCopy() {
    if (!output) return;
    navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleClear() {
    setCode(""); setOutput(""); setError("");
  }

  function loadHistory(entry) {
    setOutput(entry.result);
    setTab("editor");
  }

  // Theme colors
  const t = dark ? {
    bg: "#080c10", bg2: "rgba(10,14,20,0.92)", bg3: "rgba(255,255,255,0.018)",
    border: "rgba(255,255,255,0.06)", border2: "rgba(255,255,255,0.1)",
    text: "#cdd6f4", text2: "#7a8ea0", text3: "#3a4a5c",
    accent: "#63b3ed", accentBg: "rgba(56,139,253,0.1)", accentBorder: "rgba(56,139,253,0.28)",
    btnBg: "linear-gradient(135deg,#0f2d4a,#0a1f33)",
    gridColor: "rgba(99,179,237,0.025)", glowColor: "rgba(56,139,253,0.07)",
    kwColor: "#79c0ff", strColor: "#a5d6ff", numColor: "#f2cc60", cmtColor: "#3a4a5c",
    skelBg: "rgba(255,255,255,0.03)", errBg: "rgba(248,81,73,0.07)", errBorder: "rgba(248,81,73,0.18)",
  } : {
    bg: "#f4f6f9", bg2: "#ffffff", bg3: "#f8f9fb",
    border: "rgba(0,0,0,0.08)", border2: "rgba(0,0,0,0.14)",
    text: "#1e2a3a", text2: "#5a6a7a", text3: "#9aaabb",
    accent: "#1a6fb5", accentBg: "rgba(26,111,181,0.08)", accentBorder: "rgba(26,111,181,0.3)",
    btnBg: "linear-gradient(135deg,#1a5fa0,#134a80)",
    gridColor: "rgba(26,111,181,0.04)", glowColor: "rgba(26,111,181,0.06)",
    kwColor: "#0550ae", strColor: "#0a3069", numColor: "#953800", cmtColor: "#8a9aaa",
    skelBg: "rgba(0,0,0,0.04)", errBg: "rgba(200,50,50,0.05)", errBorder: "rgba(200,50,50,0.2)",
  };

  const css = `
    @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@300;400;500&family=Syne:wght@700;800&display=swap');
    *{box-sizing:border-box;margin:0;padding:0;}
    body{background:${t.bg};}
    .app{min-height:100vh;background:${t.bg};color:${t.text};font-family:'JetBrains Mono',monospace;padding:1.75rem;position:relative;overflow-x:hidden;transition:background 0.3s,color 0.3s;}
    .bg-grid{position:fixed;inset:0;background-image:linear-gradient(${t.gridColor} 1px,transparent 1px),linear-gradient(90deg,${t.gridColor} 1px,transparent 1px);background-size:40px 40px;pointer-events:none;z-index:0;}
    .bg-glow{position:fixed;top:-200px;left:50%;transform:translateX(-50%);width:900px;height:500px;background:radial-gradient(ellipse,${t.glowColor} 0%,transparent 70%);pointer-events:none;z-index:0;}
    .wrap{position:relative;z-index:1;max-width:1300px;margin:0 auto;}

    .header{display:flex;align-items:center;justify-content:space-between;margin-bottom:1.75rem;padding-bottom:1.1rem;border-bottom:1px solid ${t.border};}
    .hleft{display:flex;align-items:center;gap:13px;}
    .logo{width:41px;height:41px;background:${t.accentBg};border:1px solid ${t.accentBorder};border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:16px;color:${t.accent};}
    .htitle{font-family:'Syne',sans-serif;font-size:20px;font-weight:800;color:${t.text};letter-spacing:-0.4px;}
    .hsub{font-size:10px;color:${t.text3};margin-top:2px;text-transform:uppercase;letter-spacing:0.08em;}
    .hright{display:flex;align-items:center;gap:8px;}

    .badge{display:flex;align-items:center;gap:6px;background:rgba(16,185,129,0.07);border:1px solid rgba(16,185,129,0.18);border-radius:99px;padding:5px 12px;font-size:11px;color:#10b981;}
    .dot-live{width:6px;height:6px;background:#10b981;border-radius:50%;animation:pulse 2s infinite;}
    @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}

    .icon-btn{background:${t.bg3};border:1px solid ${t.border};border-radius:8px;color:${t.text2};font-size:14px;width:34px;height:34px;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:all 0.15s;}
    .icon-btn:hover{border-color:${t.border2};color:${t.text};}
    .icon-btn.active{background:${t.accentBg};border-color:${t.accentBorder};color:${t.accent};}

    .modebar{display:flex;gap:5px;margin-bottom:1.1rem;background:${t.bg3};border:1px solid ${t.border};border-radius:10px;padding:4px;}
    .mtab{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;padding:8px 10px;border-radius:7px;border:1px solid transparent;background:transparent;color:${t.text3};font-family:'JetBrains Mono',monospace;font-size:12px;cursor:pointer;transition:all 0.18s;white-space:nowrap;}
    .mtab:hover{color:${t.text2};background:${t.bg3};}
    .mtab.on{background:${t.accentBg};color:${t.accent};border-color:${t.accentBorder};}

    .grid{display:grid;grid-template-columns:1fr 1fr;gap:1.2rem;align-items:start;}

    .panel{background:${t.bg2};border:1px solid ${t.border};border-radius:14px;overflow:hidden;transition:background 0.3s,border-color 0.3s;}
    .phead{display:flex;align-items:center;justify-content:space-between;padding:10px 14px;background:${t.bg3};border-bottom:1px solid ${t.border};}
    .phead-l{display:flex;align-items:center;gap:9px;}
    .tlights{display:flex;gap:5px;}
    .tl{width:10px;height:10px;border-radius:50%;}
    .ptitle{font-size:10px;color:${t.text3};text-transform:uppercase;letter-spacing:0.1em;}

    .lang-sel{background:${t.bg3};border:1px solid ${t.border};border-radius:5px;color:${t.accent};font-family:'JetBrains Mono',monospace;font-size:11px;padding:2px 8px;cursor:pointer;outline:none;}

    .editor-wrap{display:flex;overflow:auto;max-height:340px;min-height:290px;background:transparent;}
    .editor-wrap::-webkit-scrollbar{width:3px;height:3px;}
    .editor-wrap::-webkit-scrollbar-thumb{background:${t.border2};border-radius:99px;}
    .line-nums{display:flex;flex-direction:column;padding:15px 10px 15px 14px;background:${t.bg3};border-right:1px solid ${t.border};user-select:none;min-width:42px;text-align:right;}
    .line-num{font-family:'JetBrains Mono',monospace;font-size:12px;line-height:1.85;color:${t.text3};height:calc(13px * 1.85);}
    .codearea{flex:1;width:100%;min-height:290px;background:transparent;border:none;color:${dark ? "#cdd6f4" : "#1e2a3a"};font-family:'JetBrains Mono',monospace;font-size:13px;line-height:1.85;padding:15px;resize:none;outline:none;display:block;overflow:auto;white-space:pre;}
    .codearea::placeholder{color:${t.text3};white-space:pre-wrap;}

    .drop-zone{border:2px dashed ${t.border2};border-radius:8px;margin:0 14px 12px;padding:14px;text-align:center;font-size:11px;color:${t.text3};cursor:pointer;transition:all 0.2s;}
    .drop-zone:hover{border-color:${t.accent};color:${t.accent};background:${t.accentBg};}

    .pfoot{display:flex;align-items:center;justify-content:space-between;padding:9px 14px;border-top:1px solid ${t.border};background:${t.bg3};}
    .meta{font-size:10px;color:${t.text3};}
    .btns{display:flex;gap:7px;align-items:center;}

    .clr-btn{background:transparent;border:1px solid ${t.border};border-radius:7px;color:${t.text3};font-family:'JetBrains Mono',monospace;font-size:11px;padding:7px 12px;cursor:pointer;transition:all 0.15s;}
    .clr-btn:hover{color:${t.text2};border-color:${t.border2};}

    .run-btn{display:flex;align-items:center;gap:7px;padding:8px 17px;background:${t.btnBg};border:1px solid ${t.accentBorder};border-radius:8px;color:${t.accent};font-family:'JetBrains Mono',monospace;font-size:12px;cursor:pointer;transition:all 0.2s;}
    .run-btn:hover:not(:disabled){box-shadow:0 0 18px ${t.glowColor};transform:translateY(-1px);}
    .run-btn:disabled{opacity:0.35;cursor:not-allowed;transform:none;}

    .outbody{padding:15px;min-height:290px;max-height:440px;overflow-y:auto;font-size:13px;line-height:1.9;white-space:pre-wrap;word-break:break-word;color:${t.text2};}
    .outbody::-webkit-scrollbar{width:3px;}
    .outbody::-webkit-scrollbar-thumb{background:${t.border2};border-radius:99px;}

    .empty{display:flex;flex-direction:column;align-items:center;justify-content:center;height:250px;gap:10px;color:${t.text3};text-align:center;}
    .empty-icon{font-size:26px;}
    .empty-txt{font-size:12px;line-height:1.8;}

    .skel div{height:12px;background:${t.skelBg};border-radius:4px;margin-bottom:10px;animation:sk 1.4s infinite;}
    @keyframes sk{0%,100%{opacity:0.3}50%{opacity:0.7}}

    .result{animation:fup 0.35s ease;color:${t.text};}
    @keyframes fup{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}

    .err{margin:14px;padding:11px 13px;background:${t.errBg};border:1px solid ${t.errBorder};border-radius:8px;color:#f85149;font-size:12px;line-height:1.7;}

    .smbtn{background:transparent;border:1px solid ${t.border};border-radius:6px;color:${t.text3};font-family:'JetBrains Mono',monospace;font-size:10px;padding:3px 9px;cursor:pointer;transition:all 0.15s;}
    .smbtn:hover{color:${t.text2};border-color:${t.border2};}
    .smbtn.ok{color:#10b981;border-color:rgba(16,185,129,0.25);}

    .sdot{width:6px;height:6px;border-radius:50%;}
    .sdot.thinking{background:#f6ad55;animation:pulse 1s infinite;}
    .sdot.done{background:#10b981;}
    .sdot.idle{background:${t.text3};}
    .srow{display:flex;align-items:center;gap:7px;}

    .export-row{display:flex;gap:5px;}

    .pure-output{font-family:'JetBrains Mono',monospace;font-size:14px;line-height:1.9;background:rgba(0,0,0,0.25);border:1px solid rgba(255,255,255,0.06);border-radius:8px;padding:16px;color:#a8ff78;white-space:pre-wrap;word-break:break-word;animation:fup 0.3s ease;}

    .info-card{display:flex;flex-direction:column;gap:0;border:1px solid ${t.border};border-radius:10px;overflow:hidden;animation:fup 0.3s ease;}
    .info-row{display:flex;align-items:baseline;gap:0;border-bottom:1px solid ${t.border};padding:9px 14px;}
    .info-row:last-child{border-bottom:none;}
    .info-row:nth-child(odd){background:${t.bg3};}
    .info-key{font-size:11px;color:${t.accent};text-transform:uppercase;letter-spacing:0.08em;min-width:150px;font-weight:500;}
    .info-val{font-size:13px;color:${t.text};flex:1;}

    .hist-panel{background:${t.bg2};border:1px solid ${t.border};border-radius:14px;overflow:hidden;max-height:580px;display:flex;flex-direction:column;}
    .hist-head{padding:11px 14px;background:${t.bg3};border-bottom:1px solid ${t.border};font-size:10px;color:${t.text3};text-transform:uppercase;letter-spacing:0.1em;display:flex;justify-content:space-between;align-items:center;}
    .hist-list{overflow-y:auto;flex:1;}
    .hist-list::-webkit-scrollbar{width:3px;}
    .hist-list::-webkit-scrollbar-thumb{background:${t.border2};border-radius:99px;}
    .hist-item{padding:11px 14px;border-bottom:1px solid ${t.border};cursor:pointer;transition:background 0.15s;}
    .hist-item:hover{background:${t.bg3};}
    .hist-top{display:flex;align-items:center;gap:7px;margin-bottom:4px;}
    .hist-mode{font-size:10px;color:${t.accent};background:${t.accentBg};border:1px solid ${t.accentBorder};border-radius:4px;padding:1px 7px;}
    .hist-time{font-size:10px;color:${t.text3};margin-left:auto;}
    .hist-code{font-size:11px;color:${t.text2};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .hist-empty{display:flex;align-items:center;justify-content:center;height:120px;font-size:12px;color:${t.text3};}

    .tab-bar{display:flex;gap:5px;margin-bottom:1.1rem;}
    .tab-btn{padding:6px 14px;border-radius:7px;border:1px solid ${t.border};background:transparent;color:${t.text3};font-family:'JetBrains Mono',monospace;font-size:11px;cursor:pointer;transition:all 0.15s;}
    .tab-btn:hover{color:${t.text2};}
    .tab-btn.on{background:${t.accentBg};border-color:${t.accentBorder};color:${t.accent};}
  `;

  return (
    <>
      <style>{css}</style>
      <div className="app">
        <div className="bg-grid" />
        <div className="bg-glow" />
        <div className="wrap">

          {/* Header */}
          <div className="header">
            <div className="hleft">
              <div className="logo">&lt;/&gt;</div>
              <div>
                <div className="htitle">Code Explainer</div>
                <div className="hsub">AI-powered · B.Tech edition</div>
              </div>
            </div>
            <div className="hright">
              <div className="badge">
                <div className="dot-live" />
                Groq · LLaMA 3.3
              </div>
              <button className="icon-btn" onClick={() => setDark(d => !d)} title="Toggle theme">
                {dark ? "☀" : "☾"}
              </button>
              <button className={`icon-btn ${tab === "history" ? "active" : ""}`} onClick={() => setTab(t => t === "history" ? "editor" : "history")} title="History">
                ☰
              </button>
            </div>
          </div>

          {/* Mode bar */}
          <div className="modebar">
            {MODES.map(m => (
              <button key={m.id} className={`mtab ${mode === m.id ? "on" : ""}`} onClick={() => setMode(m.id)}>
                <span>{m.icon}</span>{m.label}
              </button>
            ))}
          </div>

          {/* Tab bar */}
          <div className="tab-bar">
            <button className={`tab-btn ${tab === "editor" ? "on" : ""}`} onClick={() => setTab("editor")}>⌨ Editor</button>
            <button className={`tab-btn ${tab === "history" ? "on" : ""}`} onClick={() => setTab("history")}>
              ☰ History {history.length > 0 && `(${history.length})`}
            </button>
          </div>

          {tab === "editor" && (
            <div className="grid">

              {/* Input panel */}
              <div className="panel">
                <div className="phead">
                  <div className="phead-l">
                    <div className="tlights">
                      <div className="tl" style={{ background: "#ff5f57" }} />
                      <div className="tl" style={{ background: "#febc2e" }} />
                      <div className="tl" style={{ background: "#28c840" }} />
                    </div>
                    <span className="ptitle">input.code</span>
                  </div>
                  <select className="lang-sel" value={lang} onChange={e => setLang(e.target.value)}>
                    {LANGS.map(l => <option key={l}>{l}</option>)}
                  </select>
                </div>

                {/* File drop zone */}
                <div
                  className="drop-zone"
                  onClick={() => fileRef.current.click()}
                  onDrop={handleDrop}
                  onDragOver={e => e.preventDefault()}
                >
                  ↑ drop a file or click to upload &nbsp;(.js .py .cpp .java .ts .go ...)
                  <input ref={fileRef} type="file" accept=".js,.ts,.py,.cpp,.java,.c,.go,.rs,.rb,.php,.swift,.kt" style={{ display: "none" }} onChange={handleFileUpload} />
                </div>

                {/* Editor with line numbers */}
                <div className="editor-wrap">
                  <div className="line-nums" aria-hidden="true">
                    {(code || "\n").split("\n").map((_, i) => (
                      <div key={i} className="line-num">{i + 1}</div>
                    ))}
                  </div>
                  <textarea
                    ref={textareaRef}
                    className="codearea"
                    value={code}
                    onChange={e => setCode(e.target.value)}
                    placeholder={"// paste your code here or drop a file above..."}
                    spellCheck={false}
                  />
                </div>

                <div className="pfoot">
                  <span className="meta">{code.split("\n").length} lines · {code.length} chars</span>
                  <div className="btns">
                    <button className="clr-btn" onClick={handleClear}>clear</button>
                    <button className="run-btn" onClick={handleAnalyze} disabled={!code.trim() || loading}>
                      {loading ? "analyzing..." : `run ${selectedMode.icon}`}
                    </button>
                  </div>
                </div>
              </div>

              {/* Output panel */}
              <div className="panel">
                <div className="phead">
                  <div className="srow">
                    <div className={`sdot ${loading ? "thinking" : output ? "done" : "idle"}`} />
                    <span className="ptitle">{loading ? "thinking..." : "output.txt"}</span>
                  </div>
                  <div className="btns">
                    <div className="export-row">
                      <button className="smbtn" onClick={exportTXT} disabled={!output} title="Export as TXT">↓ TXT</button>
                      <button className="smbtn" onClick={exportPDF} disabled={!output} title="Export as PDF">↓ PDF</button>
                    </div>
                    <button className={`smbtn ${copied ? "ok" : ""}`} onClick={handleCopy} disabled={!output}>
                      {copied ? "✓ copied" : "copy"}
                    </button>
                  </div>
                </div>

                <div className="outbody">
                  {error && <div className="err">⚠ {error}</div>}
                  {!error && loading && (
                    <div className="skel">
                      {[88,72,80,60,78,65,82,55,70,75].map((w,i) => (
                        <div key={i} style={{ width: `${w}%`, animationDelay: `${i*0.08}s` }} />
                      ))}
                    </div>
                  )}
                  {!error && !loading && !output && (
                    <div className="empty">
                      <div className="empty-icon">◎</div>
                      <div className="empty-txt">paste code or drop a file on the left<br />select a mode and click run</div>
                    </div>
                  )}
                  {!error && !loading && output && selectedMode.pure && (
                    <div className="pure-output">{output}</div>
                  )}
                  {!error && !loading && output && selectedMode.info && (
                    <div className="info-card">
                      {output.split("\n").filter(l => l.trim()).map((line, i) => {
                        const idx = line.indexOf(":");
                        if (idx === -1) return <div key={i} className="info-row"><span className="info-val">{line}</span></div>;
                        const key = line.slice(0, idx).trim();
                        const val = line.slice(idx + 1).trim();
                        return (
                          <div key={i} className="info-row">
                            <span className="info-key">{key}</span>
                            <span className="info-val">{val || "—"}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {!error && !loading && output && !selectedMode.pure && !selectedMode.info && (
                    <div className="result">{output}</div>
                  )}
                </div>
              </div>

            </div>
          )}

          {tab === "history" && (
            <div className="hist-panel">
              <div className="hist-head">
                <span>Analysis history ({history.length})</span>
                {history.length > 0 && (
                  <button className="smbtn" onClick={() => setHistory([])}>clear all</button>
                )}
              </div>
              <div className="hist-list">
                {history.length === 0 && (
                  <div className="hist-empty">No history yet. Run an analysis first.</div>
                )}
                {history.map(entry => (
                  <div key={entry.id} className="hist-item" onClick={() => loadHistory(entry)}>
                    <div className="hist-top">
                      <span className="hist-mode">{entry.icon} {entry.mode}</span>
                      <span style={{ fontSize: "10px", color: "#3a4a5c" }}>{entry.lang}</span>
                      <span className="hist-time">{entry.time}</span>
                    </div>
                    <div className="hist-code">{entry.code}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      </div>
    </>
  );
}
