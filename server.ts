import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("icd.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password TEXT,
    role TEXT,
    full_name TEXT
  );

  CREATE TABLE IF NOT EXISTS containers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    container_number TEXT UNIQUE,
    size TEXT,
    type TEXT,
    status TEXT DEFAULT 'Pending ICD Review',
    bl_number TEXT,
    vessel_name TEXT,
    voyage TEXT,
    cargo_type TEXT, -- FCL, LCL, Empty
    nomination_type TEXT, -- Private, Standard
    nomination_letter_url TEXT,
    gate_in_date DATETIME,
    gate_out_date DATETIME,
    verification_status TEXT DEFAULT 'Pending', -- Pending, Approved, Rejected
    verification_remarks TEXT,
    verified_by INTEGER,
    verified_at DATETIME,
    billing_status TEXT DEFAULT 'Unpaid', -- Unpaid, Proforma, Paid
    delivery_status TEXT DEFAULT 'Pending', -- Pending, Ready, Delivered
    yard_location TEXT, -- Block-Row-Tier
    notes TEXT,
    client_id INTEGER,
    shipping_line_id INTEGER,
    FOREIGN KEY(verified_by) REFERENCES users(id),
    FOREIGN KEY(client_id) REFERENCES users(id),
    FOREIGN KEY(shipping_line_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS port_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    container_id INTEGER,
    discharge_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    handling_charges REAL,
    payment_status TEXT DEFAULT 'Unpaid',
    FOREIGN KEY(container_id) REFERENCES containers(id)
  );

  CREATE TABLE IF NOT EXISTS invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    container_id INTEGER,
    invoice_number TEXT UNIQUE,
    type TEXT, -- Proforma, Tax
    amount REAL,
    status TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(container_id) REFERENCES containers(id)
  );

  CREATE TABLE IF NOT EXISTS transfers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    container_id INTEGER,
    request_type TEXT,
    status TEXT DEFAULT 'Pending',
    requested_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(container_id) REFERENCES containers(id)
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    action TEXT,
    details TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

// Seed default users if empty
const userCount = db.prepare("SELECT count(*) as count FROM users").get() as { count: number };
if (userCount.count === 0) {
  const insertUser = db.prepare("INSERT INTO users (username, password, role, full_name) VALUES (?, ?, ?, ?)");
  insertUser.run("admin", "admin123", "ROLE_BROAD_ICD_ADMIN", "Broad ICD Admin");
  insertUser.run("ops", "ops123", "ROLE_BROAD_ICD_OPERATIONS", "Operations Officer");
  insertUser.run("client", "client123", "ROLE_CLIENT", "Import Client Ltd");
  insertUser.run("shipping", "ship123", "ROLE_SHIPPING_LINE", "Maersk Line");
  insertUser.run("customs", "tra123", "ROLE_TRA_CUSTOMS", "TRA Customs Officer");
  insertUser.run("port", "port123", "ROLE_PORT_AUTHORITY", "Port Authority Officer");
  insertUser.run("finance", "fin123", "ROLE_FINANCE", "Finance Officer");
  insertUser.run("interchange", "int123", "ROLE_INTERCHANGE", "Interchange Officer");
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Auth API
  app.post("/api/login", (req, res) => {
    const { username, password } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE username = ? AND password = ?").get(username, password) as any;
    if (user) {
      const { password, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } else {
      res.status(401).json({ error: "Invalid credentials" });
    }
  });

  // Users API
  app.get("/api/users", (req, res) => {
    const users = db.prepare("SELECT id, username, role, full_name FROM users").all();
    res.json(users);
  });

  app.post("/api/users", (req, res) => {
    const { username, password, role, full_name, admin_id } = req.body;
    try {
      const info = db.prepare("INSERT INTO users (username, password, role, full_name) VALUES (?, ?, ?, ?)")
        .run(username, password, role, full_name);
      
      db.prepare("INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)")
        .run(admin_id, "User Creation", `Created user ${username} with role ${role}`);
        
      res.json({ id: info.lastInsertRowid });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  // System Status API
  app.get("/api/system/modules", (req, res) => {
    const modules = [
      { id: 'MODULE_USER_MANAGEMENT', name: 'User Management', status: 'Active' },
      { id: 'MODULE_CONTAINER_NOMINATION', name: 'Container Nomination', status: 'Active' },
      { id: 'MODULE_SHIPPING_LINE_INTERFACE', name: 'Shipping Line Interface', status: 'Active' },
      { id: 'MODULE_TANCIS_INTERFACE', name: 'TANCIS Interface', status: 'Active' },
      { id: 'MODULE_PORT_OPERATIONS', name: 'Port Operations', status: 'Active' },
      { id: 'MODULE_TRANSPORT_MANAGEMENT', name: 'Transport Management', status: 'Active' },
      { id: 'MODULE_CUSTOMS_CLEARANCE', name: 'Customs Clearance', status: 'Active' },
      { id: 'MODULE_PAYMENTS', name: 'Payments & Billing', status: 'Active' },
      { id: 'MODULE_YARD_MANAGEMENT', name: 'Yard Management', status: 'Active' },
      { id: 'MODULE_INTERCHANGE', name: 'Interchange', status: 'Active' },
      { id: 'MODULE_DELIVERY', name: 'Delivery Tracking', status: 'Active' },
      { id: 'MODULE_REPORTING', name: 'Reporting & Analytics', status: 'Active' },
      { id: 'MODULE_AUDIT_LOGS', name: 'Audit Logs', status: 'Active' }
    ];
    res.json(modules);
  });

  // Containers API
  app.get("/api/containers", (req, res) => {
    const containers = db.prepare("SELECT * FROM containers ORDER BY id DESC").all();
    res.json(containers);
  });

  // Reports API
  app.get("/api/reports/inventory", (req, res) => {
    const stats = db.prepare(`
      SELECT status, COUNT(*) as count 
      FROM containers 
      GROUP BY status
    `).all();
    res.json(stats);
  });

  app.get("/api/reports/gate", (req, res) => {
    const gateIn = db.prepare(`
      SELECT date(gate_in_date) as date, COUNT(*) as count 
      FROM containers 
      WHERE gate_in_date IS NOT NULL 
      GROUP BY date(gate_in_date)
    `).all();
    const gateOut = db.prepare(`
      SELECT date(gate_out_date) as date, COUNT(*) as count 
      FROM containers 
      WHERE gate_out_date IS NOT NULL 
      GROUP BY date(gate_out_date)
    `).all();
    res.json({ gateIn, gateOut });
  });

  app.get("/api/reports/revenue", (req, res) => {
    const portRevenue = db.prepare("SELECT SUM(handling_charges) as total FROM port_records WHERE payment_status = 'Paid'").get() as any;
    const icdRevenue = db.prepare("SELECT SUM(amount) as total FROM invoices WHERE status = 'Paid'").get() as any;
    res.json({
      port: portRevenue.total || 0,
      icd: icdRevenue.total || 0
    });
  });

  // 1. Client Nomination
  app.post("/api/containers/nominate", (req, res) => {
    const { container_number, size, type, bl_number, vessel_name, voyage, cargo_type, nomination_type, nomination_letter_url, user_id } = req.body;
    try {
      const info = db.prepare(`
        INSERT INTO containers (container_number, size, type, bl_number, vessel_name, voyage, cargo_type, nomination_type, nomination_letter_url, status, client_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending ICD Review', ?)
      `).run(container_number, size, type, bl_number, vessel_name, voyage, cargo_type, nomination_type, nomination_letter_url, user_id);
      
      db.prepare("INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)")
        .run(user_id, "Nomination", `Container ${container_number} nominated by client`);
        
      res.json({ id: info.lastInsertRowid });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  // 2. ICD Admin Review
  app.post("/api/containers/review-nomination", (req, res) => {
    const { id, status, user_id } = req.body; // status: 'Approved' or 'Rejected'
    const newStatus = status === 'Approved' ? 'Awaiting Shipping Line Approval' : 'Nomination Rejected';
    db.prepare("UPDATE containers SET status = ? WHERE id = ?").run(newStatus, id);
    
    db.prepare("INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)")
      .run(user_id, "Nomination Review", `Container ID ${id} ${status} by ICD Admin`);
      
    res.json({ success: true });
  });

  // 3. Shipping Line Approval
  app.post("/api/containers/shipping-approve", (req, res) => {
    const { id, user_id } = req.body;
    db.prepare("UPDATE containers SET status = 'Manifest Submitted', shipping_line_id = ? WHERE id = ?").run(user_id, id);
    
    db.prepare("INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)")
      .run(user_id, "Shipping Approval", `Manifest submitted for Container ID ${id}`);
      
    res.json({ success: true });
  });

  // 4. Port Discharge
  app.post("/api/containers/port-discharge", (req, res) => {
    const { id, user_id } = req.body;
    db.prepare("UPDATE containers SET status = 'At Port' WHERE id = ?").run(id);
    db.prepare("INSERT INTO port_records (container_id, handling_charges) VALUES (?, ?)")
      .run(id, 150.00); // Default handling charge
    
    db.prepare("INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)")
      .run(user_id, "Port Discharge", `Container ID ${id} discharged at port`);
      
    res.json({ success: true });
  });

  // 5. Port Payment
  app.post("/api/containers/port-pay", (req, res) => {
    const { id, user_id } = req.body;
    db.prepare("UPDATE port_records SET payment_status = 'Paid' WHERE container_id = ?").run(id);
    db.prepare("UPDATE containers SET status = 'Ready for Transfer' WHERE id = ?").run(id);
    
    db.prepare("INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)")
      .run(user_id, "Port Payment", `Port handling charges paid for Container ID ${id}. Status: Ready for Transfer`);
      
    res.json({ success: true });
  });

  // 6. TANCIS Declaration
  app.post("/api/containers/tancis-declare", (req, res) => {
    const { id, truck_number, user_id } = req.body;
    db.prepare("UPDATE containers SET status = 'Declared in TANCIS', notes = ? WHERE id = ?").run(`Truck: ${truck_number}`, id);
    
    db.prepare("INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)")
      .run(user_id, "TANCIS Declaration", `Container ID ${id} declared with truck ${truck_number}`);
      
    res.json({ success: true });
  });

  // 7. Customs Verification
  app.post("/api/containers/customs-verify", (req, res) => {
    const { id, status, remarks, user_id } = req.body; // status: 'Approved' or 'Held'
    const newStatus = status === 'Approved' ? 'Customs Cleared' : 'Held by Customs';
    db.prepare("UPDATE containers SET status = ?, verification_remarks = ? WHERE id = ?").run(newStatus, remarks, id);
    
    db.prepare("INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)")
      .run(user_id, "Customs Verification", `Container ID ${id} ${status} by TRA Customs`);
      
    res.json({ success: true });
  });

  // 8. Gate In at ICD
  app.post("/api/containers/gate-in", (req, res) => {
    const { id, seal_number, condition, user_id } = req.body;
    db.prepare(`
      UPDATE containers 
      SET status = 'At ICD Yard', gate_in_date = CURRENT_TIMESTAMP, notes = ?
      WHERE id = ?
    `).run(`Seal: ${seal_number}, Condition: ${condition}`, id);
    
    db.prepare("INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)")
      .run(user_id, "Gate In", `Container ID ${id} arrived at Broad ICD`);
      
    res.json({ success: true });
  });

  // 9. Generate Loading Permit
  app.post("/api/containers/generate-permit", (req, res) => {
    const { id, user_id } = req.body;
    db.prepare("UPDATE containers SET status = 'Ready for Delivery', billing_status = 'Paid' WHERE id = ?").run(id);
    
    db.prepare("INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)")
      .run(user_id, "Loading Permit", `Loading permit generated for Container ID ${id}. Status: Ready for Delivery`);
      
    res.json({ success: true });
  });

  // 10. Interchange Release
  app.post("/api/containers/interchange-release", (req, res) => {
    const { id, user_id } = req.body;
    db.prepare("UPDATE containers SET status = 'Out for Delivery' WHERE id = ?").run(id);
    
    db.prepare("INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)")
      .run(user_id, "Interchange Release", `Container ID ${id} released for delivery`);
      
    res.json({ success: true });
  });

  // 11. Delivery Completion
  app.post("/api/containers/delivery-complete", (req, res) => {
    const { id, user_id } = req.body;
    db.prepare("UPDATE containers SET status = 'Delivered', gate_out_date = CURRENT_TIMESTAMP WHERE id = ?").run(id);
    
    db.prepare("INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)")
      .run(user_id, "Delivery Completion", `Container ID ${id} delivery confirmed`);
      
    res.json({ success: true });
  });

  app.post("/api/containers/yard-move", (req, res) => {
    const { id, yard_location, user_id } = req.body;
    db.prepare("UPDATE containers SET yard_location = ? WHERE id = ?").run(yard_location, id);
    
    db.prepare("INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)")
      .run(user_id, "Yard Move", `Container ID ${id} moved to ${yard_location}`);
      
    res.json({ success: true });
  });

  app.post("/api/containers/notes", (req, res) => {
    const { id, notes, user_id } = req.body;
    db.prepare("UPDATE containers SET notes = ? WHERE id = ?").run(notes, id);
    
    db.prepare("INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)")
      .run(user_id, "Update Notes", `Notes updated for Container ID ${id}`);
      
    res.json({ success: true });
  });

  // Transfers API
  app.get("/api/transfers", (req, res) => {
    const transfers = db.prepare(`
      SELECT t.*, c.container_number, c.size, c.type 
      FROM transfers t 
      JOIN containers c ON t.container_id = c.id 
      ORDER BY requested_at DESC
    `).all();
    res.json(transfers);
  });

  app.post("/api/transfers", (req, res) => {
    const { container_id, request_type, user_id } = req.body;
    db.prepare(`
      INSERT INTO transfers (container_id, request_type, status)
      VALUES (?, ?, 'Pending')
    `).run(container_id, request_type);
    
    db.prepare("INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)")
      .run(user_id, "Transfer Request", `Requested ${request_type} for Container ID ${container_id}`);
      
    res.json({ success: true });
  });

  app.post("/api/transfers/update", (req, res) => {
    const { id, status, user_id } = req.body;
    db.prepare("UPDATE transfers SET status = ? WHERE id = ?").run(status, id);
    
    db.prepare("INSERT INTO audit_logs (user_id, action, details) VALUES (?, ?, ?)")
      .run(user_id, "Transfer Update", `Transfer ID ${id} marked as ${status}`);
      
    res.json({ success: true });
  });

  // Logs API
  app.get("/api/logs", (req, res) => {
    const logs = db.prepare(`
      SELECT l.*, u.full_name, u.role 
      FROM audit_logs l 
      JOIN users u ON l.user_id = u.id 
      ORDER BY timestamp DESC LIMIT 100
    `).all();
    res.json(logs);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
