import React, { useState, useEffect } from "react";
import MapEditor from "./MapEditor";
import { floydNormalWithSteps, floydEncryptedWithSteps } from "./floyd";

const INF = 9999;

function defaultNodes() {
  return [
    { id: "A", lat: 12.9716, lng: 77.5946 },
    { id: "B", lat: 12.2958, lng: 76.6394 },
    { id: "C", lat: 11.0168, lng: 76.9558 }
  ];
}

export default function App(){
  // Auth (very simple)
  const [user, setUser] = useState(() => localStorage.getItem("ppe_user") || "");
  const [loginName, setLoginName] = useState("");
  // Map / graph
  const [nodes, setNodes] = useState(defaultNodes());
  const [edges, setEdges] = useState([
    { from:"A", to:"B", weight:4, risk:2 },
    { from:"B", to:"C", weight:6, risk:3 },
    { from:"A", to:"C", weight:10, risk:5 }
  ]);
  const [selectedNodes, setSelectedNodes] = useState([]); // for edge create
  const [mode, setMode] = useState("normal"); // normal / encrypted / safety / military
  const [matrix, setMatrix] = useState(null);
  const [normalSteps, setNormalSteps] = useState([]);
  const [encSteps, setEncSteps] = useState([]);
  const [normalResult, setNormalResult] = useState(null);
  const [encResult, setEncResult] = useState(null);
  const [pathEdgesSet, setPathEdgesSet] = useState(new Set());
  const [source, setSource] = useState(null);
  const [dest, setDest] = useState(null);

  // Login handlers
  function handleLogin(e){
    e.preventDefault();
    if (!loginName) return alert("Enter name");
    setUser(loginName);
    localStorage.setItem("ppe_user", loginName);
  }
  function logout(){ setUser(""); localStorage.removeItem("ppe_user"); }

  // Map click handler - add node
  function onMapClick(latlng){
    const id = String.fromCharCode(65 + nodes.length); // next letter
    const node = { id, lat: latlng.lat, lng: latlng.lng };
    setNodes(n => [...n, node]);
  }

  function onSelectNode(id){
    // for creating edges: select two nodes then prompt weight
    if (selectedNodes.includes(id)) {
      setSelectedNodes(s => s.filter(x => x !== id));
      return;
    }
    const newSel = [...selectedNodes, id];
    if (newSel.length === 2) {
      const w = prompt(`Enter weight for edge ${newSel[0]} ↔ ${newSel[1]}`, "5");
      if (w !== null) {
        setEdges(es => [...es, { from:newSel[0], to:newSel[1], weight: Number(w), risk: 1 }]);
      }
      setSelectedNodes([]);
    } else {
      setSelectedNodes(newSel);
    }
  }

  // Build adjacency matrix from current nodes/edges with mode adjustments
  function buildMatrix(){
    const labels = nodes.map(n => n.id);
    const n = labels.length;
    const idx = Object.fromEntries(labels.map((id,i)=>[id,i]));
    const M = Array.from({length:n}, ()=>Array(n).fill(INF));
    for (let i=0;i<n;i++) M[i][i]=0;
    edges.forEach(e=>{
      const i = idx[e.from]; const j = idx[e.to];
      if (i===undefined || j===undefined) return;
      let w = e.weight;
      if (mode === "safety") w = e.weight + e.risk*6;
      if (mode === "military") w = e.weight + e.risk*4;
      M[i][j] = Math.min(M[i][j], w);
      M[j][i] = Math.min(M[j][i], w);
    });
    setMatrix({ M, labels });
    return { M, labels, idx };
  }

  // Compute both normal and encrypted runs and set steps/results
  async function computeAll(){
    const built = buildMatrix();
    if (!built) return;
    const { M, labels } = built;
    const t0 = performance.now();
    const normal = floydNormalWithSteps(M);
    const t1 = performance.now();
    const enc = await floydEncryptedWithSteps(M, 0); // 0 delay for speed
    const t2 = performance.now();
    setNormalSteps(normal.steps);
    setNormalResult({ result: normal.result, labels });
    setEncSteps(enc.steps);
    setEncResult({ result: enc.result, labels });
    alert(`Computed. Normal: ${(t1-t0).toFixed(2)} ms, Encrypted: ${(t2-t1).toFixed(2)} ms`);
  }

  // Compute shortest path from source->dest and highlight path edges
  function computeShortestPathSingle() {
    if (!matrix) buildMatrix(); // ensure matrix
    const matinfo = matrix;
    if (!matinfo) return alert("Run compute first (or build matrix)");
    const { M, labels } = matinfo;
    if (!source || !dest) return alert("Select source and destination from dropdowns");
    // we have result in normalResult.result; use that to reconstruct path shortest path via simple Dijkstra for pair
    // We'll run Dijkstra (since Floyd gave pairwise distances but not next-hop)
    const start = labels.indexOf(source);
    const goal = labels.indexOf(dest);
    const n = M.length;
    const dist = Array(n).fill(Infinity);
    const prev = Array(n).fill(null);
    const used = Array(n).fill(false);
    dist[start] = 0;
    for (let it=0; it<n; it++){
      let u = -1, best = Infinity;
      for (let i=0;i<n;i++) if(!used[i] && dist[i] < best){ best = dist[i]; u = i; }
      if (u === -1) break;
      used[u]=true;
      for (let v=0; v<n; v++){
        if (M[u][v] < INF) {
          if (dist[v] > dist[u] + M[u][v]) {
            dist[v] = dist[u] + M[u][v];
            prev[v] = u;
          }
        }
      }
    }
    if (dist[goal] === Infinity) return alert("No path found.");
    // reconstruct path nodes
    const pathNodes = [];
    for (let at = goal; at !== null; at = prev[at]) pathNodes.push(at);
    pathNodes.reverse();
    // create edge keys set
    const edgeSet = new Set();
    for (let i=0;i<pathNodes.length-1;i++){
      const a = labels[pathNodes[i]], b = labels[pathNodes[i+1]];
      edgeSet.add(`${a}-${b}`); edgeSet.add(`${b}-${a}`);
    }
    setPathEdgesSet(edgeSet);
    alert(`Shortest path ${source}→${dest} cost ${dist[goal]}`);
  }

  // helpers to clear
  function clearHighlights(){ setPathEdgesSet(new Set()); }

  return (
    <div style={{fontFamily:"system-ui,Arial", padding:18}}>
      {!user ? (
        <div style={{maxWidth:420, margin:"30px auto", padding:16, border:"1px solid #ddd", borderRadius:8}}>
          <h2>Login</h2>
          <form onSubmit={handleLogin}>
            <div style={{marginBottom:8}}>
              <input value={loginName} onChange={e=>setLoginName(e.target.value)} placeholder="Your name" style={{padding:8,width:"100%"}} />
            </div>
            <div style={{display:"flex", gap:8}}>
              <button style={{padding:"8px 12px"}}>Login</button>
              <button type="button" onClick={()=>{ setLoginName("examiner"); setUser("examiner"); localStorage.setItem("ppe_user","examiner") }}>Quick as Examiner</button>
            </div>
          </form>
        </div>
      ) : (
        <>
          <div style={{display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12}}>
            <div>
              <h1 style={{margin:0}}>PPE-FW Route Planner — User: {user}</h1>
              <div style={{fontSize:13,color:"#555"}}>Mode: <b>{mode}</b></div>
            </div>
            <div style={{display:"flex", gap:8}}>
              <select value={mode} onChange={e=>setMode(e.target.value)}>
                <option value="normal">Normal</option>
                <option value="encrypted">Encrypted/Military (privacy)</option>
                <option value="safety">Women-Safety (risk weighted)</option>
                <option value="military">Military (exposure penalty)</option>
              </select>
              <button onClick={computeAll} style={{padding:"8px 12px"}}>Compute All-Pairs (Show Steps)</button>
              <button onClick={computeShortestPathSingle} style={{padding:"8px 12px"}}>Compute Shortest Path (selected)</button>
              <button onClick={clearHighlights} style={{padding:"8px 12px"}}>Clear Path</button>
              <button onClick={logout} style={{padding:"8px 12px"}}>Logout</button>
            </div>
          </div>

          <div style={{display:"grid", gridTemplateColumns:"1fr 420px", gap:12}}>
            <div>
              <MapEditor
                nodes={nodes}
                edges={edges}
                onMapClick={onMapClick}
                onSelectNode={onSelectNode}
                selectedNodes={selectedNodes}
                pathEdges={pathEdgesSet}
                mode={mode}
              />
              <div style={{marginTop:8, display:"flex", gap:8, alignItems:"center"}}>
                <div style={{fontSize:13}}>Nodes: {nodes.length} | Edges: {edges.length}</div>
                <div style={{marginLeft:12}}>
                  <label>Source:
                    <select value={source||""} onChange={e=>setSource(e.target.value)} style={{marginLeft:6}}>
                      <option value="">--</option>
                      {nodes.map(n=> <option key={n.id} value={n.id}>{n.id}</option>)}
                    </select>
                  </label>
                  <label style={{marginLeft:8}}>Dest:
                    <select value={dest||""} onChange={e=>setDest(e.target.value)} style={{marginLeft:6}}>
                      <option value="">--</option>
                      {nodes.map(n=> <option key={n.id} value={n.id}>{n.id}</option>)}
                    </select>
                  </label>
                </div>
              </div>
            </div>

            <div>
              <div style={{padding:12, border:"1px solid #ddd", borderRadius:8, background:"#fafafa", marginBottom:10}}>
                <h3 style={{marginTop:0}}>Intermediate Steps (Normal)</h3>
                <div style={{height:160, overflow:"auto", background:"#fff", padding:8}}>
                  {normalSteps.length === 0 ? <div style={{color:"#777"}}>No normal steps computed — click Compute All-Pairs</div> :
                    <pre style={{fontSize:11}}>{ JSON.stringify(normalSteps[normalSteps.length-1].matrix, null, 2) }</pre>
                  }
                </div>
              </div>

              <div style={{padding:12, border:"1px solid #ddd", borderRadius:8, background:"#f8fafc", marginBottom:10}}>
                <h3 style={{marginTop:0}}>Intermediate Steps (Encrypted — ciphertexts visible)</h3>
                <div style={{height:160, overflow:"auto", background:"#001017", color:"#a8f0d1", padding:8}}>
                  {encSteps.length === 0 ? <div style={{color:"#777"}}>No encrypted steps — choose Encrypted mode and compute</div> :
                    <pre style={{fontSize:11}}>{ JSON.stringify(encSteps[encSteps.length-1].matrix, null, 2) }</pre>
                  }
                </div>
              </div>

              <div style={{padding:12, border:"1px solid #ddd", borderRadius:8, background:"#fff"}}>
                <h3 style={{marginTop:0}}>Final Results (Decrypted)</h3>
                <div style={{height:160, overflow:"auto", padding:8}}>
                  { (normalResult || encResult) ? (
                    <div>
                      <div style={{fontSize:13, marginBottom:6}}>Normal shortest paths (matrix):</div>
                      <pre style={{fontSize:12}}>{ normalResult ? JSON.stringify(normalResult.result, null, 2) : "Run normal" }</pre>
                      <div style={{fontSize:13, marginTop:8}}>Encrypted-run decrypted result:</div>
                      <pre style={{fontSize:12}}>{ encResult ? JSON.stringify(encResult.result, null, 2) : "Run encrypted" }</pre>
                    </div>
                  ) : <div style={{color:"#777"}}>No results yet</div>}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
