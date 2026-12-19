(() => {
  const state = {
    config: null,
    provider: null,
    signer: null,
    readContract: null,
    writeContract: null,
    account: null,
  };

  const els = {
    networkStatus: document.getElementById("networkStatus"),
    accountAddress: document.getElementById("accountAddress"),
    contractAddress: document.getElementById("contractAddress"),
    totalUsers: document.getElementById("totalUsers"),
    configBanner: document.getElementById("configBanner"),
    connectBtn: document.getElementById("connectBtn"),
    refreshBtn: document.getElementById("refreshBtn"),
    loginForm: document.getElementById("loginForm"),
    registerForm: document.getElementById("registerForm"),
    queryForm: document.getElementById("queryForm"),
    updateForm: document.getElementById("updateForm"),
    loginFeedback: document.getElementById("loginFeedback"),
    registerFeedback: document.getElementById("registerFeedback"),
    queryFeedback: document.getElementById("queryFeedback"),
    updateFeedback: document.getElementById("updateFeedback"),
    userProfile: document.getElementById("userProfile"),
  };

  /* --------------------------------------------------------------------------
   * Accessible Tabs (focusgroup + keyboard fallback + hidden="until-found")
   * ------------------------------------------------------------------------ */
  function initTabs() {
    const tablist = document.querySelector('[role="tablist"]');
    const tabs = [...tablist.querySelectorAll('[role="tab"]')];
    const panels = [...document.querySelectorAll('[role="tabpanel"]')];
    const hasNativeFocusgroup = Object.hasOwn(HTMLElement.prototype, "focusGroup");

    function activateTab(selectedTab, { moveFocus = false } = {}) {
      for (const tab of tabs) {
        const isSelected = tab === selectedTab;
        tab.setAttribute("aria-selected", String(isSelected));
        tab.toggleAttribute("focusgroupstart", isSelected);
        if (!hasNativeFocusgroup) {
          tab.tabIndex = isSelected ? 0 : -1;
        }
      }

      for (const panel of panels) {
        const matches = panel.getAttribute("aria-labelledby") === selectedTab.id;
        if (matches) {
          panel.hidden = false;
        } else {
          panel.hidden = "until-found";
        }
      }

      selectedTab.scrollIntoView({
        block: "nearest",
        inline: "nearest",
        container: "nearest",
      });

      if (moveFocus) {
        selectedTab.focus();
      }
    }

    tabs.forEach((tab) => {
      if (!hasNativeFocusgroup) {
        tab.tabIndex = tab.getAttribute("aria-selected") === "true" ? 0 : -1;
      }

      tab.addEventListener("click", () => activateTab(tab));

      // Selection follows focus when arrowing in native focusgroup or fallback
      tab.addEventListener("focus", () => {
        if (tab.getAttribute("aria-selected") !== "true") {
          activateTab(tab);
        }
      });
    });

    if (!hasNativeFocusgroup) {
      tablist.addEventListener("keydown", (event) => {
        const index = tabs.indexOf(document.activeElement);
        if (index === -1) return;

        let nextIndex = null;
        if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
        else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = tabs.length - 1;

        if (nextIndex !== null) {
          event.preventDefault();
          activateTab(tabs[nextIndex], { moveFocus: true });
        }
      });
    }

    // Sync tab selection when browser Find-in-Page reveals a hidden="until-found" panel
    panels.forEach((panel) => {
      panel.addEventListener("beforematch", () => {
        const matchingTab = document.getElementById(panel.getAttribute("aria-labelledby"));
        if (matchingTab) {
          activateTab(matchingTab);
        }
      });
    });
  }

  /* --------------------------------------------------------------------------
   * Accessible Form Validation (:user-invalid + ARIA sync + fallback)
   * ------------------------------------------------------------------------ */
  function initAccessibleValidation() {
    const supportsUserInvalid = CSS.supports("selector(:user-invalid)");

    const linkError = (el, shown) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute("aria-describedby") || "")
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
      else el.removeAttribute("aria-describedby");
    };

    const announcer = document.createElement("div");
    announcer.setAttribute("aria-live", "polite");
    announcer.classList.add("visually-hidden");
    document.body.append(announcer);

    let announceTimer;
    let announcedField;

    const spokenText = (node) => {
      const copy = node.cloneNode(true);
      copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
      copy
        .querySelectorAll('[role="img"][aria-label]')
        .forEach((n) => n.replaceWith(`${n.getAttribute("aria-label")}: `));
      return copy.textContent.replace(/\s+/g, " ").trim();
    };

    const announceError = (el) => {
      const error = document.getElementById(el.dataset.error);
      if (!error) return;
      const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : "";
      clearTimeout(announceTimer);
      announcer.textContent = "";
      announcedField = el;
      announceTimer = setTimeout(() => {
        announcer.textContent = label + spokenText(error);
      }, 500);
    };

    const dirtyState = new WeakMap();
    const flagged = new WeakSet();
    const announced = new WeakSet();

    const isFieldUserInvalid = (el) => {
      if (supportsUserInvalid) {
        return el.matches(":user-invalid");
      }
      return el.classList.contains("user-invalid-fallback");
    };

    const updateFallbackClasses = (el) => {
      if (supportsUserInvalid) return;
      const valid = el.validity.valid;
      el.classList.toggle("user-invalid-fallback", !valid);
      el.classList.toggle("user-valid-fallback", valid);
    };

    const syncAria = (el, announce = false) => {
      if (!el?.matches?.("input, select, textarea")) return;
      const invalid = isFieldUserInvalid(el);
      if (invalid) {
        if (announce && !announced.has(el)) {
          announceError(el);
          announced.add(el);
        }
        el.setAttribute("aria-invalid", "true");
        linkError(el, true);
        flagged.add(el);
      } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
        el.setAttribute("aria-invalid", "false");
        linkError(el, false);
        flagged.delete(el);
        announced.delete(el);
        if (announcedField === el) {
          clearTimeout(announceTimer);
          announcer.textContent = "";
        }
      }
    };

    document.querySelectorAll("input, select, textarea").forEach((el) => syncAria(el));

    document.addEventListener(
      "blur",
      (e) => {
        const el = e.target;
        if (!el?.matches?.("input, select, textarea")) return;
        if (!supportsUserInvalid) {
          const st = dirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
          st.hasBlurred = true;
          dirtyState.set(el, st);
          if (st.hasInteracted) updateFallbackClasses(el);
        }
        syncAria(el, true);
      },
      true
    );

    document.addEventListener("input", (e) => {
      const el = e.target;
      if (!el?.matches?.("input, select, textarea")) return;
      if (!supportsUserInvalid) {
        const st = dirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
        st.hasInteracted = true;
        dirtyState.set(el, st);
        if (st.hasBlurred) updateFallbackClasses(el);
      }
      if (el.hasAttribute("aria-invalid")) syncAria(el);
    });

    document.addEventListener(
      "change",
      (e) => {
        const el = e.target;
        if (!el?.matches?.("input, select, textarea")) return;
        if (!supportsUserInvalid) {
          const st = dirtyState.get(el) || { hasInteracted: false, hasBlurred: false };
          st.hasInteracted = true;
          dirtyState.set(el, st);
          if (st.hasBlurred) updateFallbackClasses(el);
        }
        syncAria(el, true);
      },
      true
    );

    document.addEventListener(
      "invalid",
      (e) => {
        const el = e.target;
        if (!el?.matches?.("input, select, textarea")) return;
        if (!supportsUserInvalid) {
          dirtyState.set(el, { hasInteracted: true, hasBlurred: true });
          updateFallbackClasses(el);
        }
        announced.add(el);
        syncAria(el);
      },
      true
    );

    document.addEventListener(
      "reset",
      (e) => {
        const form = e.target;
        setTimeout(() => {
          for (const el of form.elements || []) {
            dirtyState.delete(el);
            el.classList?.remove("user-invalid-fallback", "user-valid-fallback");
            syncAria(el);
          }
        });
      },
      true
    );

    return {
      validateForm(form) {
        let firstInvalid = null;
        for (const el of form.elements) {
          if (!el.matches?.("input, select, textarea")) continue;
          el.value = el.value.trim();
          if (!el.checkValidity()) {
            if (!firstInvalid) firstInvalid = el;
          }
        }
        if (firstInvalid) {
          firstInvalid.focus();
          return false;
        }
        return true;
      },
    };
  }

  /* --------------------------------------------------------------------------
   * UI Helpers
   * ------------------------------------------------------------------------ */
  function shortAddress(address) {
    if (!address) return "未连接";
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  }

  function showFeedback(el, type, message) {
    el.className = `feedback ${type}`;
    el.textContent = message;
    el.hidden = false;
  }

  function setBanner(message) {
    if (!message) {
      els.configBanner.hidden = true;
      els.configBanner.textContent = "";
      return;
    }
    els.configBanner.textContent = message;
    els.configBanner.hidden = false;
  }

  function formatContractError(error) {
    const customErrorMap = {
      InvalidIdNumber: "身份证号/用户标识长度无效（需 1–100 字节）。",
      InvalidName: "姓名长度无效（需 1–100 字节）。",
      InvalidCid: "IPFS CID 无效（所有 3 个 CID 均不能为空且不超过 128 字节）。",
      UserAlreadyExists: "该用户标识已注册，请勿重复注册。",
      UserDoesNotExist: "未找到该用户标识对应的链上记录。",
      UnauthorizedAccount: "无权修改：仅原始注册钱包地址可更新此用户的 CID。",
    };

    const data = error?.data || error?.error?.data;
    if (data && state.readContract) {
      try {
        const parsed = state.readContract.interface.parseError(data);
        if (parsed && customErrorMap[parsed.name]) {
          return customErrorMap[parsed.name];
        }
      } catch (_) {
        // Fall through to generic handling
      }
    }

    if (error?.code === "ACTION_REJECTED" || error?.code === 4001) {
      return "您已取消钱包交易签名。";
    }
    return error?.shortMessage || error?.reason || error?.message || "操作失败，请检查网络和钱包状态。";
  }

  /* --------------------------------------------------------------------------
   * Blockchain Connection
   * ------------------------------------------------------------------------ */
  async function loadContractConfig() {
    const res = await fetch("./contract-config.json", { cache: "no-store" });
    if (!res.ok) {
      throw new Error("MISSING_CONFIG");
    }
    const config = await res.json();
    if (!config.address || !Array.isArray(config.abi) || config.abi.length === 0) {
      throw new Error("INVALID_CONFIG");
    }
    return config;
  }

  async function initBlockchain({ requestWallet = false } = {}) {
    if (typeof window.ethers === "undefined") {
      els.networkStatus.textContent = "ethers.js 加载失败";
      els.networkStatus.className = "status-value status-error";
      setBanner("未能加载 ethers.js，请检查网络连接后刷新页面。");
      return;
    }

    try {
      state.config = await loadContractConfig();
      els.contractAddress.textContent = shortAddress(state.config.address);
      els.contractAddress.title = state.config.address;
      setBanner("");
    } catch (_) {
      els.networkStatus.textContent = "未部署合约";
      els.networkStatus.className = "status-value status-error";
      els.contractAddress.textContent = "缺少配置";
      setBanner(
        "未检测到 frontend/contract-config.json。请先启动本地链并执行 npm run deploy:local 或 npm run deploy:ganache 部署合约。"
      );
      return;
    }

    try {
      if (window.ethereum) {
        const browserProvider = new window.ethers.BrowserProvider(window.ethereum);
        if (requestWallet) {
          await window.ethereum.request({ method: "eth_requestAccounts" });
        }
        const accounts = await browserProvider.send("eth_accounts", []);
        state.provider = browserProvider;
        state.signer = accounts.length > 0 ? await browserProvider.getSigner() : null;
        state.account = accounts[0] || null;
      } else {
        const rpcUrl = state.config.rpcUrl || "http://127.0.0.1:8545";
        const rpcProvider = new window.ethers.JsonRpcProvider(rpcUrl);
        state.provider = rpcProvider;
        try {
          state.signer = await rpcProvider.getSigner(0);
          state.account = await state.signer.getAddress();
        } catch (_) {
          state.signer = null;
          state.account = null;
        }
      }

      const network = await state.provider.getNetwork();
      const currentChainId = Number(network.chainId);
      const expectedChainId = Number(state.config.chainId);

      state.readContract = new window.ethers.Contract(
        state.config.address,
        state.config.abi,
        state.provider
      );
      state.writeContract = state.signer
        ? new window.ethers.Contract(state.config.address, state.config.abi, state.signer)
        : null;

      els.accountAddress.textContent = shortAddress(state.account);
      els.accountAddress.title = state.account || "";
      els.connectBtn.textContent = state.account ? "已连接钱包" : "连接钱包";

      if (expectedChainId && currentChainId !== expectedChainId) {
        els.networkStatus.textContent = `链 ID 不匹配 (${currentChainId})`;
        els.networkStatus.className = "status-value status-error";
        setBanner(
          `当前钱包网络 Chain ID 为 ${currentChainId}，但合约部署在 ${state.config.network} (Chain ID: ${expectedChainId})，请在钱包中切换网络。`
        );
        els.totalUsers.textContent = "—";
        return;
      }

      const total = await state.readContract.totalUsers();
      els.totalUsers.textContent = total.toString();
      els.networkStatus.textContent = `${state.config.network} (#${currentChainId})`;
      els.networkStatus.className = "status-value status-ok";
    } catch (error) {
      console.error("Blockchain connection error:", error);
      els.networkStatus.textContent = "连接失败";
      els.networkStatus.className = "status-value status-error";
      setBanner(`无法连接区块链节点：${formatContractError(error)}`);
    }
  }

  async function ensureWriteContract() {
    if (!state.writeContract) {
      await initBlockchain({ requestWallet: true });
    }
    if (!state.writeContract) {
      throw new Error("请先连接钱包账户以发送链上交易。");
    }
    return state.writeContract;
  }

  /* --------------------------------------------------------------------------
   * Form Handlers
   * ------------------------------------------------------------------------ */
  function bindFormHandlers(validator) {
    els.loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!validator.validateForm(els.loginForm)) return;
      if (!state.readContract) {
        showFeedback(els.loginFeedback, "error", "合约尚未就绪，请先连接区块链网络。");
        return;
      }

      const idNumber = document.getElementById("loginId").value;
      const name = document.getElementById("loginName").value;
      const submitBtn = els.loginForm.querySelector('button[type="submit"]');
      submitBtn.disabled = true;

      try {
        showFeedback(els.loginFeedback, "info", "正在链上校验身份信息...");
        const ok = await state.readContract.login(idNumber, name);
        if (ok) {
          showFeedback(els.loginFeedback, "success", "验证通过！身份证号与姓名与链上记录一致。");
        } else {
          showFeedback(els.loginFeedback, "error", "验证失败：用户未注册或姓名不匹配。");
        }
      } catch (error) {
        showFeedback(els.loginFeedback, "error", formatContractError(error));
      } finally {
        submitBtn.disabled = false;
      }
    });

    els.registerForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!validator.validateForm(els.registerForm)) return;

      const idNumber = document.getElementById("regId").value;
      const name = document.getElementById("regName").value;
      const cids = [
        document.getElementById("cid1").value,
        document.getElementById("cid2").value,
        document.getElementById("cid3").value,
      ];

      const submitBtn = els.registerForm.querySelector('button[type="submit"]');
      submitBtn.disabled = true;

      try {
        const contract = await ensureWriteContract();
        showFeedback(els.registerFeedback, "info", "请在钱包中确认注册交易...");
        const tx = await contract.register(idNumber, name, cids);
        showFeedback(els.registerFeedback, "info", `交易已提交 (${shortAddress(tx.hash)})，等待区块确认...`);
        await tx.wait();
        showFeedback(els.registerFeedback, "success", `注册成功！交易哈希：${tx.hash}`);
        els.registerForm.reset();
        await initBlockchain();
      } catch (error) {
        showFeedback(els.registerFeedback, "error", formatContractError(error));
      } finally {
        submitBtn.disabled = false;
      }
    });

    els.queryForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!validator.validateForm(els.queryForm)) return;
      if (!state.readContract) {
        showFeedback(els.queryFeedback, "error", "合约尚未就绪，请先连接区块链网络。");
        return;
      }

      const idNumber = document.getElementById("queryId").value;
      const submitBtn = els.queryForm.querySelector('button[type="submit"]');
      submitBtn.disabled = true;
      els.userProfile.hidden = true;

      try {
        showFeedback(els.queryFeedback, "info", "正在查询链上档案...");
        const exists = await state.readContract.isRegistered(idNumber);
        if (!exists) {
          showFeedback(els.queryFeedback, "error", "该用户标识尚未在链上注册。");
          return;
        }

        const [storedId, name, cids, owner, registeredAt] = await state.readContract.getUser(idNumber);
        const formattedTime = new Date(Number(registeredAt) * 1000).toLocaleString("zh-CN");

        els.userProfile.replaceChildren();
        const rows = [
          ["用户标识", storedId, false],
          ["姓名", name, false],
          ["注册账户", owner, true],
          ["注册时间", formattedTime, false],
        ];

        for (const [label, value, isMono] of rows) {
          const row = document.createElement("div");
          row.className = "profile-row";
          const dt = document.createElement("dt");
          dt.textContent = label;
          const dd = document.createElement("dd");
          if (isMono) dd.className = "mono";
          dd.textContent = value;
          row.append(dt, dd);
          els.userProfile.append(row);
        }

        const cidRow = document.createElement("div");
        cidRow.className = "profile-row";
        const cidDt = document.createElement("dt");
        cidDt.textContent = "IPFS CID";
        const cidDd = document.createElement("dd");
        const ol = document.createElement("ol");
        ol.className = "cid-list mono";
        for (const cid of cids) {
          const li = document.createElement("li");
          li.textContent = cid;
          ol.append(li);
        }
        cidDd.append(ol);
        cidRow.append(cidDt, cidDd);
        els.userProfile.append(cidRow);

        els.userProfile.hidden = false;
        showFeedback(els.queryFeedback, "success", "查询成功，已展示链上存储的用户信息。");
      } catch (error) {
        showFeedback(els.queryFeedback, "error", formatContractError(error));
      } finally {
        submitBtn.disabled = false;
      }
    });

    els.updateForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!validator.validateForm(els.updateForm)) return;

      const idNumber = document.getElementById("updateId").value;
      const cids = [
        document.getElementById("updateCid1").value,
        document.getElementById("updateCid2").value,
        document.getElementById("updateCid3").value,
      ];

      const submitBtn = els.updateForm.querySelector('button[type="submit"]');
      submitBtn.disabled = true;

      try {
        const contract = await ensureWriteContract();
        showFeedback(els.updateFeedback, "info", "请在钱包中确认更新 CID 交易...");
        const tx = await contract.updateCids(idNumber, cids);
        showFeedback(els.updateFeedback, "info", `交易已提交 (${shortAddress(tx.hash)})，等待区块确认...`);
        await tx.wait();
        showFeedback(els.updateFeedback, "success", `CID 更新成功！交易哈希：${tx.hash}`);
        els.updateForm.reset();
      } catch (error) {
        showFeedback(els.updateFeedback, "error", formatContractError(error));
      } finally {
        submitBtn.disabled = false;
      }
    });
  }

  /* --------------------------------------------------------------------------
   * Bootstrap
   * ------------------------------------------------------------------------ */
  function main() {
    initTabs();
    const validator = initAccessibleValidation();
    bindFormHandlers(validator);

    els.connectBtn.addEventListener("click", () => initBlockchain({ requestWallet: true }));
    els.refreshBtn.addEventListener("click", () => initBlockchain());

    if (window.ethereum) {
      window.ethereum.on("accountsChanged", () => initBlockchain());
      window.ethereum.on("chainChanged", () => initBlockchain());
    }

    initBlockchain();
  }

  main();
})();
