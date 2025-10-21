import React, { useState } from "react";
import MapView from "./MapView";
import { LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip } from "recharts";

const API = "http://localhost:4000";

function defaultNodes() {
  return [
    { id: "A", lat: 12.9716, lng: 77.5946 },
    { id: "B", lat: 12.2958, lng: 76.6394 },
    { id: "C", lat: 11.0168, lng: 76.9558 },
    { id: "D", lat: 13.0827, lng: 80.2707 }
  ];
}

function defaultEdges() {
  return [
    { from: "A", to: "B", weight: 4, risk: 2 },
    { from: "A", to: "C", weight: 8, risk: 5 },
    { from: "B", to: "C", weight: 2, risk: 1 },
    { from: "B", to: "D", weight: 6, risk: 3 },
    { from: "C", to: "D", weight: 3, risk: 2 }
  ];
}

export default function App() {
  const [nodes, setNodes] = useState(defaultNodes());
  const [edges, setEdges] = useState(defaultEdges());
  const [mode, setMode] = useState("normal"); // normal, safety, military, encrypted
  const [matrix, setMatrix] = useState(null);
  const [result, setResult] = useState(null);
  const [encSteps, setEncSteps] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [contactPhone, setContactPhone] = useState("");
  const [history, setHistory] = useState([]);

  function buildMatrix() {
    const labels = nodes.map(n => n.id);
    const n = labels.length;
    const INF = 9999;
    const M = Array.from({length:n}, ()=>Array(n).fill(INF));
    for (let i=0;i<n;i++) M[i][i]=0;
    edges.forEach(e=>{
      const i = labels.indexOf(e.from);
      const j = labels.indexOf(e.to);
      if (i>=0 && j>=0) {
        let w = e.weight;
        if (mode === "safety") w = e.weight + e.risk*6;
        if (mode === "military") w = e.weight + e.risk*4;
        M[i][j] = w;
        M[j][i] = w;
      }
    });
    setMatrix(M);
    return M;
  }

  async function runCompute() {
    const M = buildMatrix();
    const payload = { matrix: M, mode: (mode === "encrypted" ? "encrypted" : "normal") };
    const t0 = performance.now();
    const r = await fetch(API + "/compute", {
      method: "POST", headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload)
    }).then(res=>res.json());
    const t1 = performance.now();
    setResult(r.result);
    if (r.encryptedSteps) setEncSteps(r.encryptedSteps);
    setHistory([{mode: r.mode, time: ((t1-t0)/1000).toFixed(4)}, ...history].slice(0,20));
  }

  async function registerContact() {
    if (!contactPhone) return alert("enter phone");
    const r = await fetch(API + "/contacts/register", {
      method: "POST", headers:{'Content-Type':'application/json'}, body: JSON.stringify({ phone: contactPhone })
    }).then(r=>r.json());
    setContacts(r.contacts || []);
    setContactPhone("");
  }

  async function sendAlert() {
    const loc = "approx-location"; // you can pass real GPS coordinates
    const payload = { sender: "User", message: `${mode} ALERT - need help`, location: loc };
    const r = await fetch(API + "/alert", { method: "POST", headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) }).then(r=>r.json());
    alert("Alert sent: " + JSON.stringify(r.sent || r));
  }

  const chartData = result ? result.map((row,i)=>({ name: nodes[i].id, total: row.reduce((a,b)=>a + (isFinite(b)?b:0),0) })) : [];

  return (
    <div className="container">
      <div style={{display:"flex", gap:12, alignItems:"center", marginBottom:12}}>
        <div style={{flex:1}}>
          <h2>PPE-FW Manager — Privacy Preserving Routing</h2>
          <div className="card" style={{marginTop:8}}>
            <div className="controls">
              <label className="small">Mode:
                <select className="input" value={mode} onChange={e=>setMode(e.target.value)}>
                  <option value="normal">Normal</option>
                  <option value="encrypted">Encrypted</option>
                  <option value="safety">Women-Safety</option>
                  <option value="military">Military</option>
                </select>
              </label>
              <button className="btn" onClick={runCompute}>Compute Secure Route</button>
              <button className="btn" onClick={sendAlert} style={{background:"#ff4d4f"}}>Send SOS Alert</button>
            </div>
            <div style={{marginTop:10}}>
              <small className="small">Intermediate encrypted steps (if encrypted mode):</small>
              <div style={{maxHeight:120, overflow:'auto', background:"#02111b", padding:8, marginTop:6, borderRadius:6}}>
                {encSteps ? <pre style={{fontSize:12}}>{JSON.stringify(encSteps[encSteps.length-1], null, 2)}</pre> : <div className="small">No encrypted steps yet</div>}
              </div>
            </div>
          </div>
        </div>

        <div style={{width:360}}>
          <div className="card">
            <h4>Contacts / Emergency</h4>
            <div style={{display:'flex', gap:8, marginTop:8}}>
              <input className="input" placeholder="+91XXXXXXXXXX" value={contactPhone} onChange={e=>setContactPhone(e.target.value)} />
              <button className="btn" onClick={registerContact}>Add</button>
            </div>
            <div style={{marginTop:8}}>
              <table className="table">
                <tbody>
                  {contacts.map((c,i)=>(
                    <tr key={i}><td>{c.phone}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card" style={{marginTop:12}}>
            <h4>Run History</h4>
            <div style={{maxHeight:120, overflow:'auto'}}>
              <table className="table">
                <thead><tr><th>Mode</th><th>Time(s)</th></tr></thead>
                <tbody>
                  {history.map((h,i)=>(<tr key={i}><td>{h.mode}</td><td>{h.time}</td></tr>))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <MapView nodes={nodes} edges={edges} mode={mode} />

      <div className="card" style={{marginTop:12}}>
        <h4>Result / Shortest Path Matrix</h4>
        <div style={{overflow:'auto'}}>
          {result ? (
            <table className="table">
              <tbody>
                {result.map((row,i)=>(
                  <tr key={i}>
                    <td style={{fontWeight:700}}>{nodes[i].id}</td>
                    {row.map((v,j)=>(<td key={j}>{v===9999? '∞' : v}</td>))}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <div className="small">Run compute to show result</div>}
        </div>

        <div style={{marginTop:12}}>
          <h4>Overview Chart</h4>
          <div style={{width:600, height:240}}>
            <LineChart width={600} height={240} data={chartData}>
              <Line type="monotone" dataKey="total" stroke="#82ca9d" />
              <CartesianGrid stroke="#333" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
            </LineChart>
          </div>
        </div>
      </div>
    </div>
  );
}
