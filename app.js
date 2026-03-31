(() => {
  const STORE_KEY = "proerp_state_v3";

  const style = document.createElement("style");
  style.textContent = `
    .mobile-menu-btn { display:none; }
    .sidebar-backdrop {
      position: fixed; inset: 0; background: rgba(2,6,23,.65);
      opacity: 0; pointer-events: none; transition: opacity .2s ease; z-index: 90;
    }
    .sidebar-backdrop.open { opacity: 1; pointer-events: auto; }
    .search-bar { position: relative; }
    .search-results {
      position: absolute; top: calc(100% + 10px); inset-inline: 0; z-index: 120;
      background: var(--surface); border: 1px solid var(--border); border-radius: 14px;
      box-shadow: 0 18px 40px rgba(15,23,42,.35); overflow: hidden; display: none;
    }
    .search-results.open { display: block; }
    .search-result-item {
      width: 100%; border: none; background: transparent; color: var(--text);
      text-align: inherit; padding: 12px 14px; display: flex; align-items: center;
      gap: 10px; cursor: pointer; font-family: inherit; border-bottom: 1px solid var(--border);
    }
    .search-result-item:last-child { border-bottom: none; }
    .search-result-item:hover { background: var(--surface2); }
    .search-result-meta { font-size: 11px; color: var(--text-muted); margin-inline-start: auto; }
    .empty-state {
      padding: 22px; text-align: center; color: var(--text-muted);
      border: 1px dashed var(--border); border-radius: 14px;
    }
    .action-stack { display:flex; align-items:center; gap:6px; }
    .profile-settings-card {
      display:flex; align-items:center; justify-content:space-between; gap:20px; margin-bottom:20px;
    }
    .profile-editor { display:flex; align-items:center; gap:16px; }
    .profile-avatar-large {
      width:72px; height:72px; border-radius:22px; overflow:hidden;
      background: linear-gradient(135deg, var(--accent2), var(--accent));
      display:flex; align-items:center; justify-content:center;
      color:white; font-size:26px; font-weight:800; flex-shrink:0;
    }
    .profile-avatar-large img, .user-avatar img {
      width:100%; height:100%; object-fit:cover; display:block;
    }
    .profile-editor-actions { display:flex; gap:8px; flex-wrap:wrap; }
    .ghost-btn {
      padding:10px 16px; border-radius:10px; border:1px solid var(--border);
      background: var(--surface2); color: var(--text); cursor:pointer;
      font-family: inherit; font-size: 13px;
    }
    .ghost-btn:hover { border-color: var(--accent); color: var(--accent); }
    .danger-btn:hover { border-color: var(--danger); color: var(--danger); }
    .inline-note { font-size:12px; color: var(--text-muted); }
    .task-actions { display:flex; gap:6px; }
    .task-actions button {
      width:28px; height:28px; display:inline-flex; align-items:center; justify-content:center;
      border-radius:8px; border:1px solid var(--border); background: var(--surface); color: var(--text-muted); cursor:pointer;
    }
    .task-actions button:hover { color: var(--accent); border-color: var(--accent); }
    .settings-grid { display:grid; grid-template-columns: 1fr 1fr; gap:20px; }
    .table-actions-cell, .card-actions-row { white-space: nowrap; }
    @media (max-width: 1200px) { .products-grid, .employees-grid { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 960px) {
      .mobile-menu-btn { display:inline-flex; order:-1; }
      .sidebar { transform: translateX(100%); transition: transform .25s ease; box-shadow: -12px 0 30px rgba(2,6,23,.25); }
      .sidebar.open { transform: translateX(0); }
      .main { margin-right: 0; }
      .topbar { flex-wrap: wrap; height:auto; min-height:64px; padding:14px 16px; }
      .topbar-title { flex:1 1 auto; }
      .search-bar { width:100%; order:3; }
      .content { padding:18px; }
      .kpi-grid, .bottom-grid, .stats-row, .products-grid, .employees-grid, .settings-grid,
      #reports > div[style*="grid-template-columns:repeat(2,1fr)"] { grid-template-columns: 1fr !important; }
      .profile-settings-card { flex-direction:column; align-items:stretch; }
      .profile-editor { flex-direction:column; align-items:flex-start; }
    }
  `;
  document.head.appendChild(style);

  const root = document.documentElement;
  const sidebar = document.querySelector(".sidebar");
  const topbar = document.querySelector(".topbar");
  const searchInput = document.querySelector(".search-bar input");
  const backdrop = document.createElement("div");
  backdrop.className = "sidebar-backdrop";
  document.body.appendChild(backdrop);

  const toast = (message, type = "success") => {
    if (typeof window.showToast === "function") window.showToast(message, type);
  };
  const cloneWithoutListeners = (node) => {
    if (!node) return null;
    const clone = node.cloneNode(true);
    node.replaceWith(clone);
    return clone;
  };
  const parseNumber = (value) => {
    const numeric = String(value || "").replace(/[^\d.-]/g, "");
    return numeric ? Number(numeric) : 0;
  };
  const getInitials = (name) =>
    String(name || "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase() || "ERP";
  const formatMoney = (value) => `${Number(value || 0).toLocaleString("en-US")} دج`;
  const normalizeDate = (value) => {
    if (!value) return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const digits = String(value).match(/\d+/g);
    if (!digits || digits.length < 3) return "";
    const [year, month, day] = digits;
    return `${year.padStart(4, "0")}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  };
  const displayDate = (value) => {
    const normalized = normalizeDate(value);
    return normalized ? normalized.replace(/-/g, "/") : "";
  };
  const badgeClassFromLabel = (label, fallback = "badge-blue") => {
    const val = String(label || "").toLowerCase();
    if (val.includes("vip") || val.includes("نشط") || val.includes("مكتمل") || val.includes("100")) return "badge-green";
    if (val.includes("جديد") || val.includes("معلق") || val.includes("مخطط") || val.includes("عاجل")) return "badge-orange";
    if (val.includes("ملغي") || val.includes("نفاذ") || val.includes("إجازة")) return "badge-red";
    if (val.includes("جار") || val.includes("قيد")) return "badge-blue";
    return fallback;
  };
  const applyToggleVisual = (toggle, active) => {
    if (!toggle) return;
    const dot = toggle.firstElementChild;
    toggle.classList.toggle("active", active);
    toggle.style.background = active ? "var(--accent)" : "var(--border)";
    if (dot) {
      dot.style.right = active ? "3px" : "auto";
      dot.style.left = active ? "auto" : "3px";
    }
  };
  const saveFile = (filename, content, type = "application/json;charset=utf-8") => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const emailFallbacks = [
    "saad.omari@client.dz",
    "noura.zahrani@client.dz",
    "khaled.harbi@client.dz",
    "reem.salem@client.dz",
    "omar.ghamdi@client.dz",
  ];

  const buildInitialState = () => {
    const toggles = document.querySelectorAll("#settings .toggle-switch");
    return {
      settings: {
        companyName: document.getElementById("compName")?.value || "ProERP",
        companyEmail: document.getElementById("compEmail")?.value || "info@company.dz",
        companyAddress: document.getElementById("compAddress")?.value || "",
        profileName: document.querySelector(".user-name")?.textContent.trim() || "Ahmed Al-Mansour",
        profileRole: document.querySelector(".user-role")?.textContent.trim() || "System Admin",
        profileAvatar: "",
        darkMode: toggles[0]?.classList.contains("active") ?? true,
        notifications: toggles[1]?.classList.contains("active") ?? true,
        autoBackup: toggles[2]?.classList.contains("active") ?? false,
      },
      sales: Array.from(document.querySelectorAll("#sales tbody tr")).map((row) => {
        const cells = row.querySelectorAll("td");
        return {
          id: cells[0]?.textContent.trim() || "",
          customer: cells[1]?.textContent.trim() || "",
          date: normalizeDate(cells[2]?.textContent.trim()),
          products: cells[3]?.textContent.trim() || "",
          amount: parseNumber(cells[4]?.textContent),
          payment: cells[5]?.textContent.trim() || "",
          status: cells[6]?.textContent.trim() || "",
          statusClass: cells[6]?.querySelector(".badge")?.className.split(" ").find((name) => name.startsWith("badge-")) || "badge-blue",
        };
      }),
      inventory: Array.from(document.querySelectorAll("#inventory .product-card")).map((card) => ({
        name: card.querySelector(".product-name")?.textContent.trim() || "",
        category: card.querySelector(".product-cat")?.textContent.trim() || "",
        price: parseNumber(card.querySelector(".product-price")?.textContent),
        quantity: parseNumber(card.querySelector(".badge")?.textContent),
        minStock: Math.max(5, Math.round(parseNumber(card.querySelector(".badge")?.textContent) / 2) || 5),
        icon: card.querySelector(".product-img")?.textContent.trim() || "📦",
      })),
      finance: Array.from(document.querySelectorAll("#finance .transaction-item")).map((item) => {
        const amountEl = item.querySelector(".t-amount");
        return {
          name: item.querySelector(".t-name")?.textContent.trim() || "",
          date: normalizeDate(item.querySelector(".t-date")?.textContent.trim()),
          amount: parseNumber(amountEl?.textContent),
          type: amountEl?.classList.contains("out") ? "out" : "in",
          category: "",
          notes: "",
        };
      }),
      customers: Array.from(document.querySelectorAll("#customers tbody tr")).map((row, index) => {
        const cells = row.querySelectorAll("td");
        const avatar = cells[0]?.querySelector(".avatar-sm")?.textContent.trim() || "";
        const rawEmail = cells[1]?.textContent.trim();
        return {
          name: (cells[0]?.textContent || "").replace(avatar, "").trim(),
          email: rawEmail && !rawEmail.includes("[email") ? rawEmail : emailFallbacks[index] || `customer${index + 1}@client.dz`,
          phone: cells[2]?.textContent.trim() || "",
          city: cells[3]?.textContent.trim() || "",
          orders: parseNumber(cells[4]?.textContent),
          rating: (cells[5]?.textContent.match(/★/g) || []).length || 4,
          status: cells[6]?.textContent.trim() || "",
          statusClass: cells[6]?.querySelector(".badge")?.className.split(" ").find((name) => name.startsWith("badge-")) || "badge-blue",
        };
      }),
      projects: Array.from(document.querySelectorAll("#projects tbody tr")).map((row) => {
        const cells = row.querySelectorAll("td");
        return {
          name: cells[0]?.textContent.trim() || "",
          owner: cells[1]?.textContent.trim() || "",
          startDate: normalizeDate(cells[2]?.textContent.trim()),
          endDate: normalizeDate(cells[3]?.textContent.trim()),
          budget: parseNumber(cells[4]?.textContent),
          progress: parseNumber(cells[5]?.textContent),
          status: cells[6]?.textContent.trim() || "",
          statusClass: cells[6]?.querySelector(".badge")?.className.split(" ").find((name) => name.startsWith("badge-")) || "badge-blue",
        };
      }),
      employees: Array.from(document.querySelectorAll("#hr .emp-card")).map((card) => ({
        name: card.querySelector(".emp-name")?.textContent.trim() || "",
        role: card.querySelector(".emp-role")?.textContent.trim() || "",
        status: card.querySelector(".badge")?.textContent.trim() || "",
        statusClass: card.querySelector(".badge")?.className.split(" ").find((name) => name.startsWith("badge-")) || "badge-green",
        years: parseNumber(card.querySelectorAll(".emp-stat b")[0]?.textContent),
        performance: parseNumber(card.querySelectorAll(".emp-stat b")[1]?.textContent),
        initials: card.querySelector(".emp-avatar")?.textContent.trim() || "",
      })),
      tasks: Array.from(document.querySelectorAll("#dashboard .task-item")).map((item) => ({
        title: item.querySelector(".task-text")?.textContent.trim() || "",
        status: item.querySelector(".task-priority")?.textContent.trim() || "",
        statusClass: item.querySelector(".task-priority")?.className.split(" ").find((name) => name.startsWith("badge-")) || "badge-blue",
        done: item.querySelector(".task-check")?.classList.contains("done") || false,
      })),
    };
  };

  let state;
  try {
    const stored = localStorage.getItem(STORE_KEY);
    state = stored ? { ...buildInitialState(), ...JSON.parse(stored) } : buildInitialState();
  } catch {
    state = buildInitialState();
  }

  const saveState = () => localStorage.setItem(STORE_KEY, JSON.stringify(state));
  const getStatusOptions = (items, key = "status") => Array.from(new Set(items.map((item) => item[key]).filter(Boolean)));

  const applyTheme = () => {
    if (state.settings.darkMode) {
      root.style.setProperty("--bg", "#0a0e1a");
      root.style.setProperty("--surface", "#111827");
      root.style.setProperty("--surface2", "#1a2235");
      root.style.setProperty("--text", "#e2e8f0");
      root.style.setProperty("--border", "#1e2d45");
      root.style.setProperty("--text-muted", "#64748b");
    } else {
      root.style.setProperty("--bg", "#f4f7fb");
      root.style.setProperty("--surface", "#ffffff");
      root.style.setProperty("--surface2", "#eef3f9");
      root.style.setProperty("--text", "#0f172a");
      root.style.setProperty("--border", "#d7e0ea");
      root.style.setProperty("--text-muted", "#64748b");
    }
  };

  const renderSidebarProfile = () => {
    const avatar = document.querySelector(".user-avatar");
    const name = document.querySelector(".user-name");
    const role = document.querySelector(".user-role");
    const logoSub = document.querySelector(".logo-sub");
    if (avatar) {
      avatar.innerHTML = state.settings.profileAvatar
        ? `<img src="${state.settings.profileAvatar}" alt="Profile">`
        : getInitials(state.settings.profileName);
    }
    if (name) name.textContent = state.settings.profileName;
    if (role) role.textContent = state.settings.profileRole;
    if (logoSub) logoSub.textContent = state.settings.companyName;
  };

  const ensureSettingsEnhancements = () => {
    const settingsPage = document.getElementById("settings");
    if (!settingsPage || settingsPage.querySelector(".profile-settings-card")) return;

    const profileCard = document.createElement("div");
    profileCard.className = "card profile-settings-card";
    profileCard.innerHTML = `
      <div class="profile-editor">
        <div class="profile-avatar-large" id="profileAvatarLarge"></div>
        <div>
          <div class="card-title" style="margin-bottom:6px">Profile & Workspace</div>
          <div class="inline-note">Update the administrator identity, avatar, and local demo data from one place.</div>
        </div>
      </div>
      <div class="profile-editor-actions">
        <button class="ghost-btn" id="uploadProfileBtn">Upload photo</button>
        <button class="ghost-btn danger-btn" id="removeProfileBtn">Remove photo</button>
        <button class="ghost-btn" id="resetDemoBtn">Reset demo data</button>
      </div>
    `;
    const targetGrid = settingsPage.querySelector('div[style*="grid-template-columns:1fr 1fr"]');
    settingsPage.insertBefore(profileCard, targetGrid);
    targetGrid?.classList.add("settings-grid");

    const companyCard = settingsPage.querySelector(".settings-grid .card:first-child");
    if (companyCard && !companyCard.querySelector("#profileNameInput")) {
      const container = companyCard.querySelector('div[style*="flex-direction:column"]');
      const wrapper = document.createElement("div");
      wrapper.innerHTML = `
        <div>
          <label style="font-size:12px;color:var(--text-muted);display:block;margin-bottom:6px">Admin Name</label>
          <input type="text" id="profileNameInput" style="width:100%;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:10px 14px;color:var(--text);font-family:'Cairo',sans-serif;font-size:14px;outline:none">
        </div>
        <div>
          <label style="font-size:12px;color:var(--text-muted);display:block;margin-bottom:6px">Admin Role</label>
          <input type="text" id="profileRoleInput" style="width:100%;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:10px 14px;color:var(--text);font-family:'Cairo',sans-serif;font-size:14px;outline:none">
        </div>
      `;
      container?.appendChild(wrapper);
    }

    const uploader = document.createElement("input");
    uploader.type = "file";
    uploader.accept = "image/*";
    uploader.id = "profileImageInput";
    uploader.style.display = "none";
    document.body.appendChild(uploader);

    document.getElementById("uploadProfileBtn")?.addEventListener("click", () => uploader.click());
    document.getElementById("removeProfileBtn")?.addEventListener("click", () => {
      state.settings.profileAvatar = "";
      saveState();
      renderSettings();
      toast("Profile photo removed.");
    });
    document.getElementById("resetDemoBtn")?.addEventListener("click", () => {
      localStorage.removeItem(STORE_KEY);
      location.reload();
    });
    uploader.addEventListener("change", (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        state.settings.profileAvatar = reader.result;
        saveState();
        renderSettings();
        toast("Profile photo updated.");
      };
      reader.readAsDataURL(file);
    });

    const toggles = document.querySelectorAll("#settings .toggle-switch");
    if (toggles[1]) toggles[1].id = "notificationsToggle";
    if (toggles[2]) toggles[2].id = "backupToggle";
    document.getElementById("saveSettingsBtn")?.insertAdjacentHTML("afterend", '<span class="inline-note" id="saveStatusNote"></span>');
  };

  const renderSettings = () => {
    ensureSettingsEnhancements();
    document.getElementById("compName").value = state.settings.companyName;
    document.getElementById("compEmail").value = state.settings.companyEmail;
    document.getElementById("compAddress").value = state.settings.companyAddress;
    const profileNameInput = document.getElementById("profileNameInput");
    const profileRoleInput = document.getElementById("profileRoleInput");
    if (profileNameInput) profileNameInput.value = state.settings.profileName;
    if (profileRoleInput) profileRoleInput.value = state.settings.profileRole;
    const avatarLarge = document.getElementById("profileAvatarLarge");
    if (avatarLarge) {
      avatarLarge.innerHTML = state.settings.profileAvatar
        ? `<img src="${state.settings.profileAvatar}" alt="Profile preview">`
        : getInitials(state.settings.profileName);
    }
    applyToggleVisual(document.getElementById("darkModeToggle"), state.settings.darkMode);
    applyToggleVisual(document.getElementById("notificationsToggle"), state.settings.notifications);
    applyToggleVisual(document.getElementById("backupToggle"), state.settings.autoBackup);
    renderSidebarProfile();
    applyTheme();
  };

  const renderDashboard = () => {
    const revenue = state.sales
      .filter((sale) => !String(sale.status).includes("ملغي") && !String(sale.status).toLowerCase().includes("cancel"))
      .reduce((sum, sale) => sum + sale.amount, 0);
    const kpiCards = document.querySelectorAll("#dashboard .kpi-card");
    if (kpiCards[0]) kpiCards[0].querySelector(".kpi-value").textContent = Number(revenue).toLocaleString("en-US");
    if (kpiCards[1]) kpiCards[1].querySelector(".kpi-value").textContent = String(state.sales.length);
    if (kpiCards[2]) kpiCards[2].querySelector(".kpi-value").textContent = String(state.customers.length);
    if (kpiCards[3]) kpiCards[3].querySelector(".kpi-value").textContent = String(state.inventory.length);

    const body = document.querySelector("#dashboard table tbody");
    if (body) {
      body.innerHTML = state.sales
        .slice()
        .sort((a, b) => normalizeDate(b.date).localeCompare(normalizeDate(a.date)))
        .slice(0, 5)
        .map((sale) => `
          <tr>
            <td>${sale.id}</td>
            <td><span class="avatar-sm">${getInitials(sale.customer)}</span>${sale.customer}</td>
            <td>${formatMoney(sale.amount)}</td>
            <td><span class="badge ${sale.statusClass || badgeClassFromLabel(sale.status)}">${sale.status}</span></td>
          </tr>
        `).join("");
    }

    const navBadge = document.querySelector("#nav-sales .nav-badge");
    if (navBadge) navBadge.textContent = String(state.sales.filter((sale) => (sale.statusClass || badgeClassFromLabel(sale.status)) === "badge-blue").length || state.sales.length);
  };

  const renderSales = () => {
    const table = document.querySelector("#sales table");
    const head = table?.querySelector("thead tr");
    const body = table?.querySelector("tbody");
    if (!head || !body) return;
    if (!head.querySelector(".actions-head")) {
      const th = document.createElement("th");
      th.className = "actions-head";
      th.textContent = "Actions";
      head.appendChild(th);
    }
    body.innerHTML = state.sales.map((sale, index) => `
      <tr data-index="${index}">
        <td>${sale.id}</td>
        <td>${sale.customer}</td>
        <td>${displayDate(sale.date)}</td>
        <td>${sale.products}</td>
        <td>${formatMoney(sale.amount)}</td>
        <td>${sale.payment}</td>
        <td><span class="badge ${sale.statusClass || badgeClassFromLabel(sale.status)}">${sale.status}</span></td>
        <td class="table-actions-cell">
          <div class="action-stack">
            <button class="btn-edit" data-action="edit-sale" data-index="${index}"><i class="fas fa-edit"></i></button>
            <button class="btn-delete" data-action="delete-sale" data-index="${index}"><i class="fas fa-trash"></i></button>
          </div>
        </td>
      </tr>
    `).join("");

    const stats = document.querySelectorAll("#sales .stat-mini-val");
    if (stats[0]) stats[0].textContent = String(state.sales.length);
    if (stats[1]) stats[1].textContent = String(state.sales.filter((sale) => (sale.statusClass || badgeClassFromLabel(sale.status)) === "badge-green").length);
    if (stats[2]) stats[2].textContent = String(state.sales.filter((sale) => (sale.statusClass || badgeClassFromLabel(sale.status)) === "badge-blue").length);
  };

  const renderInventory = () => {
    const grid = document.querySelector("#inventory .products-grid");
    if (!grid) return;
    grid.innerHTML = state.inventory.map((item, index) => {
      const low = item.quantity <= item.minStock;
      const near = !low && item.quantity <= item.minStock * 2;
      const badgeClass = low ? "badge-red" : near ? "badge-orange" : "badge-green";
      const badgeText = low ? `نفاذ قريب: ${item.quantity}` : `المخزون: ${item.quantity}`;
      const fillColor = low ? "var(--danger)" : near ? "var(--accent4)" : "var(--accent)";
      const fillWidth = Math.max(6, Math.min(100, Math.round((item.quantity / Math.max(item.minStock * 4, 20)) * 100)));
      return `
        <div class="product-card" data-index="${index}">
          <div class="product-img">${item.icon || "📦"}</div>
          <div class="product-name">${item.name}</div>
          <div class="product-cat">${item.category}</div>
          <div class="product-footer">
            <div class="product-price">${formatMoney(item.price)}</div>
            <span class="badge ${badgeClass}">${badgeText}</span>
          </div>
          <div class="progress-bar"><div class="progress-fill" style="width:${fillWidth}%;background:${fillColor}"></div></div>
          <div class="card-actions-row action-stack" style="margin-top:10px">
            <button class="btn-edit" style="flex:1" data-action="edit-product" data-index="${index}"><i class="fas fa-edit"></i> Edit</button>
            <button class="btn-delete" data-action="delete-product" data-index="${index}"><i class="fas fa-trash"></i></button>
          </div>
        </div>
      `;
    }).join("");

    const stats = document.querySelectorAll("#inventory .stat-mini-val");
    if (stats[0]) stats[0].textContent = String(state.inventory.length);
    if (stats[1]) stats[1].textContent = String(state.inventory.filter((item) => item.quantity <= item.minStock).length);
  };

  const renderFinance = () => {
    const list = document.querySelector("#finance .finance-grid .card:first-child > div:last-child");
    if (list) {
      list.innerHTML = state.finance.map((item, index) => `
        <div class="transaction-item" data-index="${index}">
          <div class="t-icon" style="background:${item.type === "in" ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)"};color:${item.type === "in" ? "var(--accent3)" : "var(--danger)"}">
            <i class="fas ${item.type === "in" ? "fa-arrow-down" : "fa-arrow-up"}"></i>
          </div>
          <div class="t-info">
            <div class="t-name">${item.name}</div>
            <div class="t-date">${displayDate(item.date)}</div>
          </div>
          <div class="t-amount ${item.type}">${item.type === "in" ? "+" : "-"}${formatMoney(item.amount)}</div>
          <div class="action-stack">
            <button class="btn-edit" data-action="edit-finance" data-index="${index}"><i class="fas fa-edit"></i></button>
            <button class="btn-delete" data-action="delete-finance" data-index="${index}"><i class="fas fa-trash"></i></button>
          </div>
        </div>
      `).join("");
    }

    const income = state.finance.filter((item) => item.type === "in").reduce((sum, item) => sum + item.amount, 0);
    const expenses = state.finance.filter((item) => item.type === "out").reduce((sum, item) => sum + item.amount, 0);
    const profit = income - expenses;
    const margin = income ? ((profit / income) * 100).toFixed(1) : "0.0";
    const cards = document.querySelectorAll("#finance .kpi-card");
    if (cards[0]) cards[0].querySelector(".kpi-value").textContent = formatMoney(income);
    if (cards[1]) cards[1].querySelector(".kpi-value").textContent = formatMoney(expenses);
    if (cards[2]) cards[2].querySelector(".kpi-value").textContent = formatMoney(profit);
    if (cards[3]) cards[3].querySelector(".kpi-value").textContent = `${margin}%`;
  };

  const renderCustomers = () => {
    const table = document.querySelector("#customers table");
    const head = table?.querySelector("thead tr");
    const body = table?.querySelector("tbody");
    if (!head || !body) return;
    if (!head.querySelector(".actions-head")) {
      const th = document.createElement("th");
      th.className = "actions-head";
      th.textContent = "Actions";
      head.appendChild(th);
    }
    body.innerHTML = state.customers.map((customer, index) => `
      <tr data-index="${index}">
        <td><span class="avatar-sm">${getInitials(customer.name)}</span>${customer.name}</td>
        <td><a href="mailto:${customer.email}" style="color:var(--accent)">${customer.email}</a></td>
        <td>${customer.phone}</td>
        <td>${customer.city}</td>
        <td>${customer.orders} طلب</td>
        <td>${"★".repeat(Math.max(1, Math.min(5, customer.rating || 4)))}</td>
        <td><span class="badge ${customer.statusClass || badgeClassFromLabel(customer.status)}">${customer.status}</span></td>
        <td class="table-actions-cell">
          <div class="action-stack">
            <button class="btn-edit" data-action="edit-customer" data-index="${index}"><i class="fas fa-edit"></i></button>
            <button class="btn-delete" data-action="delete-customer" data-index="${index}"><i class="fas fa-trash"></i></button>
          </div>
        </td>
      </tr>
    `).join("");
  };

  const renderProjects = () => {
    const table = document.querySelector("#projects table");
    const head = table?.querySelector("thead tr");
    const body = table?.querySelector("tbody");
    if (!head || !body) return;
    if (!head.querySelector(".actions-head")) {
      const th = document.createElement("th");
      th.className = "actions-head";
      th.textContent = "Actions";
      head.appendChild(th);
    }
    body.innerHTML = state.projects.map((project, index) => `
      <tr data-index="${index}">
        <td><b>${project.name}</b></td>
        <td>${project.owner}</td>
        <td>${displayDate(project.startDate)}</td>
        <td>${displayDate(project.endDate)}</td>
        <td>${formatMoney(project.budget)}</td>
        <td>
          <div style="display:flex;align-items:center;gap:8px;min-width:120px">
            <div class="progress-bar" style="flex:1"><div class="progress-fill" style="width:${project.progress}%;background:${project.progress >= 100 ? "var(--accent3)" : project.progress < 20 ? "var(--accent4)" : "linear-gradient(90deg, var(--accent), var(--accent2))"}"></div></div>
            <span style="font-size:12px;color:${project.progress >= 100 ? "var(--accent3)" : "var(--accent)"}">${project.progress}%</span>
          </div>
        </td>
        <td><span class="badge ${project.statusClass || badgeClassFromLabel(project.status)}">${project.status}</span></td>
        <td class="table-actions-cell">
          <div class="action-stack">
            <button class="btn-edit" data-action="edit-project" data-index="${index}"><i class="fas fa-edit"></i></button>
            <button class="btn-delete" data-action="delete-project" data-index="${index}"><i class="fas fa-trash"></i></button>
          </div>
        </td>
      </tr>
    `).join("");
  };

  const renderEmployees = () => {
    const grid = document.querySelector("#hr .employees-grid");
    if (!grid) return;
    grid.innerHTML = state.employees.map((employee, index) => `
      <div class="emp-card" data-index="${index}">
        <div class="emp-avatar" style="background:linear-gradient(135deg,#00d4ff,#7c3aed)">${employee.initials || getInitials(employee.name)}</div>
        <div class="emp-name">${employee.name}</div>
        <div class="emp-role">${employee.role}</div>
        <span class="badge ${employee.statusClass || badgeClassFromLabel(employee.status)}" style="margin-bottom:12px">${employee.status}</span>
        <div class="emp-stats">
          <div class="emp-stat"><b>${employee.years}</b>سنوات</div>
          <div class="emp-stat"><b>${employee.performance}%</b>الأداء</div>
        </div>
        <div class="card-actions-row action-stack" style="margin-top:14px;justify-content:center">
          <button class="btn-edit" data-action="edit-employee" data-index="${index}"><i class="fas fa-edit"></i></button>
          <button class="btn-delete" data-action="delete-employee" data-index="${index}"><i class="fas fa-trash"></i></button>
        </div>
      </div>
    `).join("");

    const stats = document.querySelectorAll("#hr .stat-mini-val");
    if (stats[0]) stats[0].textContent = String(state.employees.length);
    if (stats[1]) stats[1].textContent = String(state.employees.filter((employee) => (employee.statusClass || badgeClassFromLabel(employee.status)) === "badge-green").length);
    if (stats[2]) stats[2].textContent = String(state.employees.filter((employee) => (employee.statusClass || badgeClassFromLabel(employee.status)) === "badge-red" || String(employee.status).includes("إجازة")).length);
  };

  const renderTasks = () => {
    const cardHeader = document.querySelector("#dashboard .bottom-grid .card:last-child .card-header");
    if (cardHeader && !cardHeader.querySelector("#addTaskBtn")) {
      const wrap = document.createElement("div");
      wrap.innerHTML = '<button class="btn-sm" id="addTaskBtn">Add Task</button>';
      cardHeader.appendChild(wrap);
    }
    const list = document.querySelector("#dashboard .task-list");
    if (!list) return;
    list.innerHTML = state.tasks.map((task, index) => `
      <div class="task-item" data-index="${index}">
        <div class="task-check ${task.done ? "done" : ""}" data-action="toggle-task">${task.done ? '<i class="fas fa-check" style="font-size:9px"></i>' : ""}</div>
        <div class="task-text ${task.done ? "done-text" : ""}">${task.title}</div>
        <span class="badge ${task.statusClass || badgeClassFromLabel(task.status)} task-priority">${task.status}</span>
        <div class="task-actions">
          <button data-action="edit-task"><i class="fas fa-edit"></i></button>
          <button data-action="delete-task"><i class="fas fa-trash"></i></button>
        </div>
      </div>
    `).join("");
  };

  const renderAll = () => {
    renderSettings();
    renderSales();
    renderInventory();
    renderFinance();
    renderCustomers();
    renderProjects();
    renderEmployees();
    renderTasks();
    renderDashboard();
    saveState();
    if (typeof window.updateLanguage === "function") window.updateLanguage(localStorage.getItem("erp_lang") || "ar");
  };

  let activeSubmit = null;
  const ensureModal = () => {
    let modal = document.getElementById("appEntityModal");
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = "appEntityModal";
    modal.className = "modal-overlay";
    modal.innerHTML = `
      <div class="modal-box">
        <div class="modal-header">
          <div class="modal-title" id="entityModalTitle">Update</div>
          <button class="modal-close" id="entityModalClose"><i class="fas fa-times"></i></button>
        </div>
        <form id="entityModalForm">
          <div id="entityModalFields"></div>
          <div class="modal-footer">
            <button type="button" class="btn-cancel" id="entityModalCancel">Cancel</button>
            <button type="submit" class="btn-save" id="entityModalSubmit">Save</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(modal);
    const close = () => modal.classList.remove("open");
    modal.addEventListener("click", (event) => {
      if (event.target === modal) close();
    });
    modal.querySelector("#entityModalClose").addEventListener("click", close);
    modal.querySelector("#entityModalCancel").addEventListener("click", close);
    modal.querySelector("#entityModalForm").addEventListener("submit", (event) => {
      event.preventDefault();
      if (activeSubmit) activeSubmit(Object.fromEntries(new FormData(event.target).entries()));
      close();
    });
    return modal;
  };

  const openFormModal = ({ title, submitLabel = "Save", fields, values = {}, onSubmit }) => {
    const modal = ensureModal();
    modal.querySelector("#entityModalTitle").textContent = title;
    modal.querySelector("#entityModalSubmit").textContent = submitLabel;
    modal.querySelector("#entityModalFields").innerHTML = fields.map((field) => {
      const value = values[field.name] ?? "";
      if (field.type === "select") {
        return `
          <div class="form-group">
            <label class="form-label">${field.label}</label>
            <select class="form-select" name="${field.name}">
              ${field.options.map((option) => `<option value="${option}" ${String(option) === String(value) ? "selected" : ""}>${option}</option>`).join("")}
            </select>
          </div>
        `;
      }
      return `
        <div class="form-group">
          <label class="form-label">${field.label}</label>
          <input class="form-input" type="${field.type || "text"}" name="${field.name}" value="${String(value).replace(/"/g, "&quot;")}" ${field.min !== undefined ? `min="${field.min}"` : ""} ${field.max !== undefined ? `max="${field.max}"` : ""} ${field.required ? "required" : ""}>
        </div>
      `;
    }).join("");
    activeSubmit = onSubmit;
    modal.classList.add("open");
  };

  const upsertByIndex = (collection, index, value) => {
    if (index === null || index === undefined) collection.unshift(value);
    else collection[Number(index)] = value;
    renderAll();
  };

  const bindPrimaryButtons = () => {
    const salesButton = cloneWithoutListeners(document.querySelector("#sales .btn-primary"));
    salesButton?.addEventListener("click", () => openFormModal({
      title: "Sales Order",
      submitLabel: "Save order",
      fields: [
        { name: "id", label: "Order ID", required: true },
        { name: "customer", label: "Customer", required: true },
        { name: "date", label: "Date", type: "date", required: true },
        { name: "products", label: "Products", required: true },
        { name: "amount", label: "Amount", type: "number", min: 0, required: true },
        { name: "payment", label: "Payment method", required: true },
        { name: "status", label: "Status", type: "select", options: getStatusOptions(state.sales).concat(["مكتمل", "قيد التنفيذ", "معلق", "ملغي"]).filter((v, i, arr) => arr.indexOf(v) === i) },
      ],
      values: { id: `#2026-${String(state.sales.length + 1).padStart(3, "0")}`, date: new Date().toISOString().split("T")[0], products: "1 منتج", payment: state.sales[0]?.payment || "بطاقة ائتمان", status: state.sales[0]?.status || "قيد التنفيذ" },
      onSubmit: (data) => upsertByIndex(state.sales, null, { ...data, amount: Number(data.amount), statusClass: badgeClassFromLabel(data.status) }),
    }));

    const inventoryButton = cloneWithoutListeners(document.querySelector("#inventory .btn-primary"));
    inventoryButton?.addEventListener("click", () => openFormModal({
      title: "Inventory Product",
      submitLabel: "Save product",
      fields: [
        { name: "name", label: "Product name", required: true },
        { name: "category", label: "Category", required: true },
        { name: "price", label: "Price", type: "number", min: 0, required: true },
        { name: "quantity", label: "Quantity", type: "number", min: 0, required: true },
        { name: "minStock", label: "Low stock threshold", type: "number", min: 1, required: true },
        { name: "icon", label: "Icon", required: true },
      ],
      values: { icon: "📦", minStock: 5 },
      onSubmit: (data) => upsertByIndex(state.inventory, null, { ...data, price: Number(data.price), quantity: Number(data.quantity), minStock: Number(data.minStock) }),
    }));

    const financeButton = cloneWithoutListeners(document.querySelector("#finance .btn-primary"));
    financeButton?.addEventListener("click", () => openFormModal({
      title: "Finance Transaction",
      submitLabel: "Save transaction",
      fields: [
        { name: "name", label: "Transaction name", required: true },
        { name: "type", label: "Type", type: "select", options: ["in", "out"] },
        { name: "date", label: "Date", type: "date", required: true },
        { name: "amount", label: "Amount", type: "number", min: 0, required: true },
        { name: "category", label: "Category" },
        { name: "notes", label: "Notes" },
      ],
      values: { type: "in", date: new Date().toISOString().split("T")[0] },
      onSubmit: (data) => upsertByIndex(state.finance, null, { ...data, amount: Number(data.amount) }),
    }));

    const customerButton = cloneWithoutListeners(document.querySelector("#customers .btn-primary"));
    customerButton?.addEventListener("click", () => openFormModal({
      title: "Customer Profile",
      submitLabel: "Save customer",
      fields: [
        { name: "name", label: "Customer name", required: true },
        { name: "email", label: "Email", type: "email", required: true },
        { name: "phone", label: "Phone", required: true },
        { name: "city", label: "City", required: true },
        { name: "orders", label: "Orders", type: "number", min: 0, required: true },
        { name: "rating", label: "Rating", type: "number", min: 1, max: 5, required: true },
        { name: "status", label: "Status", type: "select", options: getStatusOptions(state.customers).concat(["VIP", "نشط", "جديد"]).filter((v, i, arr) => arr.indexOf(v) === i) },
      ],
      values: { rating: 4, orders: 0, status: state.customers[0]?.status || "جديد" },
      onSubmit: (data) => upsertByIndex(state.customers, null, { ...data, orders: Number(data.orders), rating: Number(data.rating), statusClass: badgeClassFromLabel(data.status) }),
    }));

    const projectButton = cloneWithoutListeners(document.querySelector("#projects .btn-primary"));
    projectButton?.addEventListener("click", () => openFormModal({
      title: "Project Record",
      submitLabel: "Save project",
      fields: [
        { name: "name", label: "Project name", required: true },
        { name: "owner", label: "Owner", required: true },
        { name: "startDate", label: "Start date", type: "date", required: true },
        { name: "endDate", label: "End date", type: "date", required: true },
        { name: "budget", label: "Budget", type: "number", min: 0, required: true },
        { name: "progress", label: "Progress %", type: "number", min: 0, max: 100, required: true },
        { name: "status", label: "Status", type: "select", options: getStatusOptions(state.projects).concat(["جارٍ", "مكتمل", "مخطط"]).filter((v, i, arr) => arr.indexOf(v) === i) },
      ],
      values: { progress: 10, status: state.projects[0]?.status || "جارٍ" },
      onSubmit: (data) => upsertByIndex(state.projects, null, { ...data, budget: Number(data.budget), progress: Number(data.progress), statusClass: badgeClassFromLabel(data.status) }),
    }));

    const employeeButton = cloneWithoutListeners(document.querySelector("#hr .btn-primary"));
    employeeButton?.addEventListener("click", () => openFormModal({
      title: "Employee Card",
      submitLabel: "Save employee",
      fields: [
        { name: "name", label: "Employee name", required: true },
        { name: "role", label: "Role", required: true },
        { name: "status", label: "Status", type: "select", options: getStatusOptions(state.employees).concat(["نشط", "إجازة"]).filter((v, i, arr) => arr.indexOf(v) === i) },
        { name: "years", label: "Years", type: "number", min: 0, required: true },
        { name: "performance", label: "Performance %", type: "number", min: 0, max: 100, required: true },
      ],
      values: { status: state.employees[0]?.status || "نشط", years: 1, performance: 90 },
      onSubmit: (data) => upsertByIndex(state.employees, null, { ...data, years: Number(data.years), performance: Number(data.performance), statusClass: badgeClassFromLabel(data.status), initials: getInitials(data.name) }),
    }));
  };

  const bindDelegatedActions = () => {
    document.addEventListener("click", (event) => {
      const button = event.target.closest("[data-action]");
      if (!button) return;
      const index = Number(button.dataset.index);
      const action = button.dataset.action;
      const removeItem = (collection, label) => {
        collection.splice(index, 1);
        renderAll();
        toast(`${label} deleted.`);
      };

      if (action === "delete-sale") return removeItem(state.sales, "Order");
      if (action === "delete-product") return removeItem(state.inventory, "Product");
      if (action === "delete-finance") return removeItem(state.finance, "Transaction");
      if (action === "delete-customer") return removeItem(state.customers, "Customer");
      if (action === "delete-project") return removeItem(state.projects, "Project");
      if (action === "delete-employee") return removeItem(state.employees, "Employee");
      if (action === "delete-task") return removeItem(state.tasks, "Task");

      if (action === "toggle-task") {
        state.tasks[index].done = !state.tasks[index].done;
        renderAll();
        return;
      }

      const openEdit = (title, fields, values, onSubmit) => openFormModal({ title, submitLabel: "Update", fields, values, onSubmit });

      if (action === "edit-sale") {
        const sale = state.sales[index];
        return openEdit("Edit Order", [
          { name: "id", label: "Order ID", required: true },
          { name: "customer", label: "Customer", required: true },
          { name: "date", label: "Date", type: "date", required: true },
          { name: "products", label: "Products", required: true },
          { name: "amount", label: "Amount", type: "number", min: 0, required: true },
          { name: "payment", label: "Payment method", required: true },
          { name: "status", label: "Status", type: "select", options: getStatusOptions(state.sales) },
        ], sale, (data) => upsertByIndex(state.sales, index, { ...data, amount: Number(data.amount), statusClass: badgeClassFromLabel(data.status) }));
      }

      if (action === "edit-product") {
        const item = state.inventory[index];
        return openEdit("Edit Product", [
          { name: "name", label: "Product name", required: true },
          { name: "category", label: "Category", required: true },
          { name: "price", label: "Price", type: "number", min: 0, required: true },
          { name: "quantity", label: "Quantity", type: "number", min: 0, required: true },
          { name: "minStock", label: "Low stock threshold", type: "number", min: 1, required: true },
          { name: "icon", label: "Icon", required: true },
        ], item, (data) => upsertByIndex(state.inventory, index, { ...data, price: Number(data.price), quantity: Number(data.quantity), minStock: Number(data.minStock) }));
      }

      if (action === "edit-finance") {
        const item = state.finance[index];
        return openEdit("Edit Transaction", [
          { name: "name", label: "Transaction name", required: true },
          { name: "type", label: "Type", type: "select", options: ["in", "out"] },
          { name: "date", label: "Date", type: "date", required: true },
          { name: "amount", label: "Amount", type: "number", min: 0, required: true },
          { name: "category", label: "Category" },
          { name: "notes", label: "Notes" },
        ], item, (data) => upsertByIndex(state.finance, index, { ...data, amount: Number(data.amount) }));
      }

      if (action === "edit-customer") {
        const customer = state.customers[index];
        return openEdit("Edit Customer", [
          { name: "name", label: "Customer name", required: true },
          { name: "email", label: "Email", type: "email", required: true },
          { name: "phone", label: "Phone", required: true },
          { name: "city", label: "City", required: true },
          { name: "orders", label: "Orders", type: "number", min: 0, required: true },
          { name: "rating", label: "Rating", type: "number", min: 1, max: 5, required: true },
          { name: "status", label: "Status", type: "select", options: getStatusOptions(state.customers) },
        ], customer, (data) => upsertByIndex(state.customers, index, { ...data, orders: Number(data.orders), rating: Number(data.rating), statusClass: badgeClassFromLabel(data.status) }));
      }

      if (action === "edit-project") {
        const project = state.projects[index];
        return openEdit("Edit Project", [
          { name: "name", label: "Project name", required: true },
          { name: "owner", label: "Owner", required: true },
          { name: "startDate", label: "Start date", type: "date", required: true },
          { name: "endDate", label: "End date", type: "date", required: true },
          { name: "budget", label: "Budget", type: "number", min: 0, required: true },
          { name: "progress", label: "Progress %", type: "number", min: 0, max: 100, required: true },
          { name: "status", label: "Status", type: "select", options: getStatusOptions(state.projects) },
        ], project, (data) => upsertByIndex(state.projects, index, { ...data, budget: Number(data.budget), progress: Number(data.progress), statusClass: badgeClassFromLabel(data.status) }));
      }

      if (action === "edit-employee") {
        const employee = state.employees[index];
        return openEdit("Edit Employee", [
          { name: "name", label: "Employee name", required: true },
          { name: "role", label: "Role", required: true },
          { name: "status", label: "Status", type: "select", options: getStatusOptions(state.employees) },
          { name: "years", label: "Years", type: "number", min: 0, required: true },
          { name: "performance", label: "Performance %", type: "number", min: 0, max: 100, required: true },
        ], employee, (data) => upsertByIndex(state.employees, index, { ...data, years: Number(data.years), performance: Number(data.performance), statusClass: badgeClassFromLabel(data.status), initials: getInitials(data.name) }));
      }

      if (action === "edit-task") {
        const task = state.tasks[index];
        return openEdit("Edit Task", [
          { name: "title", label: "Task title", required: true },
          { name: "status", label: "Priority", type: "select", options: getStatusOptions(state.tasks) },
        ], task, (data) => {
          state.tasks[index] = { ...task, ...data, done: data.status === "مكتمل", statusClass: badgeClassFromLabel(data.status) };
          renderAll();
        });
      }
    });
  };

  const bindSettings = () => {
    const saveButton = cloneWithoutListeners(document.getElementById("saveSettingsBtn"));
    saveButton?.addEventListener("click", () => {
      const email = document.getElementById("compEmail").value.trim();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) return toast("Enter a valid email address.", "error");
      state.settings.companyName = document.getElementById("compName").value.trim();
      state.settings.companyEmail = email;
      state.settings.companyAddress = document.getElementById("compAddress").value.trim();
      state.settings.profileName = document.getElementById("profileNameInput")?.value.trim() || state.settings.profileName;
      state.settings.profileRole = document.getElementById("profileRoleInput")?.value.trim() || state.settings.profileRole;
      renderSettings();
      saveState();
      const note = document.getElementById("saveStatusNote");
      if (note) note.textContent = `Saved locally at ${new Date().toLocaleTimeString()}`;
      toast("Settings saved.");
    });

    document.getElementById("darkModeToggle")?.addEventListener("click", () => { state.settings.darkMode = !state.settings.darkMode; renderSettings(); saveState(); });
    document.getElementById("notificationsToggle")?.addEventListener("click", () => { state.settings.notifications = !state.settings.notifications; renderSettings(); saveState(); });
    document.getElementById("backupToggle")?.addEventListener("click", () => { state.settings.autoBackup = !state.settings.autoBackup; renderSettings(); saveState(); });
  };

  const bindReports = () => {
    Array.from(document.querySelectorAll('#reports .card[style*="cursor:pointer"]')).forEach((card, index) => {
      const clean = cloneWithoutListeners(card);
      clean.removeAttribute("onmouseenter");
      clean.removeAttribute("onmouseleave");
      clean.addEventListener("click", () => {
        const title = clean.querySelector('[style*="font-weight:700"]')?.textContent.trim() || `report-${index + 1}`;
        const payload = [state.sales, state.employees, state.finance, state.inventory][index] || [];
        saveFile(`${title.replace(/[^\w\u0600-\u06FF-]+/g, "_")}.json`, JSON.stringify(payload, null, 2));
        toast(`${title} exported.`);
      });
    });

    const exportAllButton = cloneWithoutListeners(document.querySelector("#reports .btn-primary"));
    exportAllButton?.addEventListener("click", () => {
      saveFile("proerp-workspace-export.json", JSON.stringify(state, null, 2));
      toast("Workspace export downloaded.");
    });
  };

  const bindTopbar = () => {
    const menuButton = document.createElement("button");
    menuButton.className = "icon-btn mobile-menu-btn";
    menuButton.type = "button";
    menuButton.innerHTML = '<i class="fas fa-bars"></i>';
    topbar.insertBefore(menuButton, topbar.firstChild);
    menuButton.addEventListener("click", () => {
      sidebar.classList.toggle("open");
      backdrop.classList.toggle("open");
    });
    backdrop.addEventListener("click", () => {
      sidebar.classList.remove("open");
      backdrop.classList.remove("open");
    });

    const topbarButtons = document.querySelectorAll(".topbar-actions .icon-btn:not(#langToggle)");
    topbarButtons[0]?.addEventListener("click", () => toast(state.settings.notifications ? "Notifications center synced." : "Notifications are disabled."));
    topbarButtons[1]?.addEventListener("click", () => toast("Inbox is ready for team messages."));
    topbarButtons[2]?.addEventListener("click", async () => {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.();
      else await document.exitFullscreen?.();
    });
  };

  const bindSearch = () => {
    if (!searchInput) return;
    const results = document.createElement("div");
    results.className = "search-results";
    searchInput.parentElement.appendChild(results);

    const entries = () => [
      { page: "dashboard", label: "Dashboard", meta: "Overview" },
      { page: "sales", label: "Sales orders", meta: `${state.sales.length} records` },
      { page: "inventory", label: "Inventory", meta: `${state.inventory.length} products` },
      { page: "finance", label: "Finance", meta: `${state.finance.length} transactions` },
      { page: "customers", label: "Customers", meta: `${state.customers.length} profiles` },
      { page: "projects", label: "Projects", meta: `${state.projects.length} items` },
      { page: "hr", label: "HR", meta: `${state.employees.length} employees` },
      { page: "reports", label: "Reports", meta: "Exports and analytics" },
      { page: "settings", label: state.settings.companyName, meta: "Settings" },
      ...state.sales.map((item) => ({ page: "sales", label: item.customer, meta: item.id })),
      ...state.inventory.map((item) => ({ page: "inventory", label: item.name, meta: item.category })),
      ...state.customers.map((item) => ({ page: "customers", label: item.name, meta: item.city })),
      ...state.projects.map((item) => ({ page: "projects", label: item.name, meta: item.owner })),
      ...state.employees.map((item) => ({ page: "hr", label: item.name, meta: item.role })),
    ];

    const openPage = (pageId) => {
      const target = document.querySelector(`.nav-item[data-page="${pageId}"]`);
      if (target) target.click();
      sidebar.classList.remove("open");
      backdrop.classList.remove("open");
    };

    const renderResults = (query) => {
      const value = query.trim().toLowerCase();
      if (!value) {
        results.classList.remove("open");
        results.innerHTML = "";
        return;
      }
      const matches = entries().filter((entry) => entry.label.toLowerCase().includes(value) || entry.meta.toLowerCase().includes(value)).slice(0, 8);
      if (!matches.length) {
        results.innerHTML = '<div class="empty-state">No matching records found.</div>';
        results.classList.add("open");
        return;
      }
      results.innerHTML = matches.map((entry) => `
        <button class="search-result-item" data-page="${entry.page}">
          <i class="fas fa-search" style="color:var(--accent)"></i>
          <span>${entry.label}</span>
          <span class="search-result-meta">${entry.meta}</span>
        </button>
      `).join("");
      results.classList.add("open");
    };

    searchInput.addEventListener("input", (event) => renderResults(event.target.value));
    searchInput.addEventListener("keydown", (event) => {
      if (event.key === "Escape") results.classList.remove("open");
      if (event.key === "Enter") {
        const first = results.querySelector(".search-result-item");
        if (first) {
          event.preventDefault();
          openPage(first.dataset.page);
          results.classList.remove("open");
        }
      }
    });
    results.addEventListener("click", (event) => {
      const item = event.target.closest(".search-result-item");
      if (!item) return;
      openPage(item.dataset.page);
      results.classList.remove("open");
    });
    document.addEventListener("click", (event) => {
      if (!event.target.closest(".search-bar")) results.classList.remove("open");
    });
  };

  document.addEventListener("click", (event) => {
    if (event.target.closest("#addTaskBtn")) {
      openFormModal({
        title: "Task",
        submitLabel: "Save task",
        fields: [
          { name: "title", label: "Task title", required: true },
          { name: "status", label: "Priority", type: "select", options: getStatusOptions(state.tasks).concat(["مكتمل", "عاجل", "عادي", "مهم"]).filter((v, i, arr) => arr.indexOf(v) === i) },
        ],
        values: { status: "عادي" },
        onSubmit: (data) => {
          state.tasks.unshift({ ...data, done: data.status === "مكتمل", statusClass: badgeClassFromLabel(data.status) });
          renderAll();
        },
      });
    }
  });

  ensureSettingsEnhancements();
  bindPrimaryButtons();
  bindDelegatedActions();
  bindSettings();
  bindReports();
  bindTopbar();
  bindSearch();
  renderAll();
})();
