// Content script for Argo CD Helper
// This script runs on all pages and implements the automation features

let settings = {
  autoDelete: false,
  quickSync: false,
  autoRefresh: false,
  highlightOutOfSync: false,
  compactView: false,
  copyResourceNames: false,
  showFailingLogs: false,
  letterNavigation: false,
  customActions: false
};

// Store for custom action sequences per app
let customActionSequences = {};

// Check if current page is Argo CD
function isArgoCD() {
  const indicators = [
    document.querySelector('[class*="argo"]'),
    document.querySelector('[href*="argoproj"]'),
    document.querySelector('title')?.textContent.toLowerCase().includes('argo'),
    window.location.hostname.includes('argocd'),
    document.body.innerHTML.includes('argoproj')
  ];
  return indicators.some(indicator => indicator);
}

// Notify sidebar about Argo CD detection
function notifyArgoDetection() {
  const detected = isArgoCD();
  chrome.runtime.sendMessage({ type: 'argoDetected', detected });
}

// Load settings from storage
async function loadSettings() {
  const result = await chrome.storage.sync.get(['settings', 'customActionSequences']);
  if (result.settings) {
    settings = { ...settings, ...result.settings };
  }
  if (result.customActionSequences) {
    customActionSequences = result.customActionSequences;
  }
  applySettings();
}

// Apply settings
function applySettings() {
  if (settings.autoDelete) {
    enableAutoDelete();
  }
  if (settings.quickSync) {
    enableQuickSync();
  }
  if (settings.autoRefresh) {
    enableAutoRefresh();
  }
  if (settings.highlightOutOfSync) {
    enableHighlightOutOfSync();
  }
  if (settings.compactView) {
    enableCompactView();
  }
  if (settings.copyResourceNames) {
    enableCopyResourceNames();
  }
  if (settings.showFailingLogs) {
    enableShowFailingLogs();
  }
  if (settings.letterNavigation) {
    enableLetterNavigation();
  }
  if (settings.customActions) {
    enableCustomActions();
  }
}

// AUTO-DELETE CONFIRMATION
let deleteObserver = null;

function enableAutoDelete() {
  // Watch for modal dialogs that appear for delete confirmations
  deleteObserver = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType === 1) {
          handleDeleteDialog(node);
        }
      });
    });
  });

  deleteObserver.observe(document.body, {
    childList: true,
    subtree: true
  });

  console.log('[Argo CD Helper] Auto-delete enabled');
}

function disableAutoDelete() {
  if (deleteObserver) {
    deleteObserver.disconnect();
    deleteObserver = null;
    console.log('[Argo CD Helper] Auto-delete disabled');
  }
}

function handleDeleteDialog(node) {
  // Look for delete confirmation dialogs
  // Common patterns in Argo CD:
  // - Modal with input field asking to type the app name
  // - Dialog with "Delete" button that's initially disabled

  const possibleModal = node.querySelector ? node : node.parentElement;
  if (!possibleModal) return;

  // Check if this looks like a delete confirmation modal
  const hasDeleteButton = possibleModal.querySelector('button')?.textContent.toLowerCase().includes('delete');
  const hasConfirmInput = possibleModal.querySelector('input[type="text"]');
  const modalText = possibleModal.textContent?.toLowerCase() || '';
  const isDeleteModal = modalText.includes('delete') || modalText.includes('remove');

  if (isDeleteModal && hasConfirmInput && hasDeleteButton) {
    setTimeout(() => {
      autoFillDeleteConfirmation(possibleModal);
    }, 100);
  }
}

function autoFillDeleteConfirmation(modal) {
  // Find the input field
  const input = modal.querySelector('input[type="text"]');
  if (!input) return;

  // Find what text needs to be entered (usually shown in the modal)
  // Common patterns:
  // - "Type '<app-name>' to confirm"
  // - "Enter the application name to confirm deletion"

  const modalText = modal.textContent;

  // Try to extract the required text from the modal
  let requiredText = '';

  // Pattern 1: Text in quotes
  const quotedMatch = modalText.match(/['"]([^'"]+)['"]\s+to\s+confirm/i);
  if (quotedMatch) {
    requiredText = quotedMatch[1];
  }

  // Pattern 2: Look for placeholder or aria-label
  if (!requiredText) {
    requiredText = input.placeholder || input.getAttribute('aria-label') || '';
  }

  // Pattern 3: Look for bold or emphasized text near the input
  if (!requiredText) {
    const boldText = modal.querySelector('strong, b, em, code');
    if (boldText) {
      requiredText = boldText.textContent.trim();
    }
  }

  if (requiredText) {
    // Fill in the input
    input.value = requiredText;

    // Trigger input events to ensure the form recognizes the change
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));

    // Also try React-style events
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    nativeInputValueSetter.call(input, requiredText);
    input.dispatchEvent(new Event('input', { bubbles: true }));

    console.log('[Argo CD Helper] Auto-filled delete confirmation:', requiredText);
  }
}

// QUICK SYNC SHORTCUTS
function enableQuickSync() {
  document.addEventListener('keydown', handleSyncShortcuts);
  console.log('[Argo CD Helper] Quick sync shortcuts enabled (Ctrl+S to sync)');
}

function disableQuickSync() {
  document.removeEventListener('keydown', handleSyncShortcuts);
  console.log('[Argo CD Helper] Quick sync shortcuts disabled');
}

function handleSyncShortcuts(e) {
  // Ctrl/Cmd + S to sync
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault();
    const syncButton = findSyncButton();
    if (syncButton) {
      syncButton.click();
      console.log('[Argo CD Helper] Triggered sync via shortcut');
    }
  }
}

function findSyncButton() {
  const buttons = Array.from(document.querySelectorAll('button'));
  return buttons.find(btn => btn.textContent.toLowerCase().includes('sync'));
}

// AUTO-REFRESH
let refreshInterval = null;

function enableAutoRefresh() {
  refreshInterval = setInterval(() => {
    const refreshButton = findRefreshButton();
    if (refreshButton) {
      refreshButton.click();
      console.log('[Argo CD Helper] Auto-refreshed');
    }
  }, 30000); // 30 seconds
  console.log('[Argo CD Helper] Auto-refresh enabled (30s interval)');
}

function disableAutoRefresh() {
  if (refreshInterval) {
    clearInterval(refreshInterval);
    refreshInterval = null;
    console.log('[Argo CD Helper] Auto-refresh disabled');
  }
}

function findRefreshButton() {
  const buttons = Array.from(document.querySelectorAll('button'));
  return buttons.find(btn =>
    btn.textContent.toLowerCase().includes('refresh') ||
    btn.querySelector('[class*="refresh"]')
  );
}

// HIGHLIGHT OUT-OF-SYNC
let highlightObserver = null;

function enableHighlightOutOfSync() {
  highlightOutOfSyncApps();

  highlightObserver = new MutationObserver(() => {
    highlightOutOfSyncApps();
  });

  highlightObserver.observe(document.body, {
    childList: true,
    subtree: true
  });

  console.log('[Argo CD Helper] Highlight out-of-sync enabled');
}

function disableHighlightOutOfSync() {
  if (highlightObserver) {
    highlightObserver.disconnect();
    highlightObserver = null;
  }
  // Remove highlights
  document.querySelectorAll('.argo-helper-highlight').forEach(el => {
    el.classList.remove('argo-helper-highlight');
  });
  console.log('[Argo CD Helper] Highlight out-of-sync disabled');
}

function highlightOutOfSyncApps() {
  // Look for elements that indicate out-of-sync status
  const outOfSyncElements = document.querySelectorAll('[class*="OutOfSync"], [title*="OutOfSync"]');
  outOfSyncElements.forEach(el => {
    const appCard = el.closest('[class*="application"], [class*="card"], [class*="row"]');
    if (appCard && !appCard.classList.contains('argo-helper-highlight')) {
      appCard.classList.add('argo-helper-highlight');
      appCard.style.border = '2px solid #ff9800';
      appCard.style.boxShadow = '0 0 10px rgba(255, 152, 0, 0.3)';
    }
  });
}

// COMPACT VIEW
function enableCompactView() {
  const style = document.createElement('style');
  style.id = 'argo-helper-compact-style';
  style.textContent = `
    [class*="application-"] {
      padding: 8px !important;
      margin: 4px !important;
    }
    [class*="card"] {
      padding: 12px !important;
    }
    .row {
      margin: 4px 0 !important;
    }
  `;
  document.head.appendChild(style);
  console.log('[Argo CD Helper] Compact view enabled');
}

function disableCompactView() {
  const style = document.getElementById('argo-helper-compact-style');
  if (style) {
    style.remove();
    console.log('[Argo CD Helper] Compact view disabled');
  }
}

// Listen for settings changes
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes.settings) {
    const newSettings = changes.settings.newValue;

    // Handle each setting change
    if (newSettings.autoDelete !== settings.autoDelete) {
      newSettings.autoDelete ? enableAutoDelete() : disableAutoDelete();
    }
    if (newSettings.quickSync !== settings.quickSync) {
      newSettings.quickSync ? enableQuickSync() : disableQuickSync();
    }
    if (newSettings.autoRefresh !== settings.autoRefresh) {
      newSettings.autoRefresh ? enableAutoRefresh() : disableAutoRefresh();
    }
    if (newSettings.highlightOutOfSync !== settings.highlightOutOfSync) {
      newSettings.highlightOutOfSync ? enableHighlightOutOfSync() : disableHighlightOutOfSync();
    }
    if (newSettings.compactView !== settings.compactView) {
      newSettings.compactView ? enableCompactView() : disableCompactView();
    }
    if (newSettings.copyResourceNames !== settings.copyResourceNames) {
      newSettings.copyResourceNames ? enableCopyResourceNames() : disableCopyResourceNames();
    }
    if (newSettings.showFailingLogs !== settings.showFailingLogs) {
      newSettings.showFailingLogs ? enableShowFailingLogs() : disableShowFailingLogs();
    }
    if (newSettings.letterNavigation !== settings.letterNavigation) {
      newSettings.letterNavigation ? enableLetterNavigation() : disableLetterNavigation();
    }
    if (newSettings.customActions !== settings.customActions) {
      newSettings.customActions ? enableCustomActions() : disableCustomActions();
    }

    settings = newSettings;
  }

  if (area === 'sync' && changes.customActionSequences) {
    customActionSequences = changes.customActionSequences.newValue || {};
  }
});

// COPY RESOURCE NAMES
let copyObserver = null;

function enableCopyResourceNames() {
  addCopyButtons();

  copyObserver = new MutationObserver(() => {
    addCopyButtons();
  });

  copyObserver.observe(document.body, {
    childList: true,
    subtree: true
  });

  console.log('[Argo CD Helper] Copy resource names enabled');
}

function disableCopyResourceNames() {
  if (copyObserver) {
    copyObserver.disconnect();
    copyObserver = null;
  }
  document.querySelectorAll('.argo-helper-copy-btn').forEach(btn => btn.remove());
  console.log('[Argo CD Helper] Copy resource names disabled');
}

function addCopyButtons() {
  // Find resource names in various contexts
  const selectors = [
    '[class*="resource-name"]',
    '[class*="application-name"]',
    '[class*="app-name"]',
    'h1, h2, h3, h4',
    '[class*="title"]',
    'a[href*="/applications/"]'
  ];

  selectors.forEach(selector => {
    const elements = document.querySelectorAll(selector);
    elements.forEach(el => {
      if (el.querySelector('.argo-helper-copy-btn')) return; // Already has button

      const text = el.textContent.trim();
      if (!text || text.length > 100) return; // Skip if too long or empty

      const copyBtn = document.createElement('button');
      copyBtn.className = 'argo-helper-copy-btn';
      copyBtn.innerHTML = '📋';
      copyBtn.title = `Copy "${text}"`;
      copyBtn.style.cssText = `
        margin-left: 8px;
        padding: 2px 6px;
        background: #2196F3;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 12px;
        opacity: 0.7;
        transition: opacity 0.2s;
      `;

      copyBtn.addEventListener('mouseenter', () => {
        copyBtn.style.opacity = '1';
      });

      copyBtn.addEventListener('mouseleave', () => {
        copyBtn.style.opacity = '0.7';
      });

      copyBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        navigator.clipboard.writeText(text).then(() => {
          copyBtn.innerHTML = '✓';
          setTimeout(() => {
            copyBtn.innerHTML = '📋';
          }, 1000);
        });
      });

      el.style.position = 'relative';
      el.appendChild(copyBtn);
    });
  });
}

// SHOW FAILING LOGS
let logsObserver = null;
let logsPanel = null;

function enableShowFailingLogs() {
  createLogsPanel();
  updateFailingLogs();

  logsObserver = new MutationObserver(() => {
    updateFailingLogs();
  });

  logsObserver.observe(document.body, {
    childList: true,
    subtree: true
  });

  console.log('[Argo CD Helper] Show failing logs enabled');
}

function disableShowFailingLogs() {
  if (logsObserver) {
    logsObserver.disconnect();
    logsObserver = null;
  }
  if (logsPanel) {
    logsPanel.remove();
    logsPanel = null;
  }
  console.log('[Argo CD Helper] Show failing logs disabled');
}

function createLogsPanel() {
  if (logsPanel) return;

  logsPanel = document.createElement('div');
  logsPanel.id = 'argo-helper-logs-panel';
  logsPanel.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    width: 400px;
    max-height: 300px;
    background: #1e1e1e;
    border: 2px solid #f44336;
    border-radius: 8px;
    padding: 12px;
    z-index: 10000;
    overflow-y: auto;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    font-family: monospace;
    font-size: 12px;
    color: #e0e0e0;
    display: none;
  `;

  const header = document.createElement('div');
  header.style.cssText = `
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
    padding-bottom: 8px;
    border-bottom: 1px solid #333;
  `;

  const title = document.createElement('div');
  title.textContent = 'Failing Resources';
  title.style.cssText = `
    color: #f44336;
    font-weight: bold;
    font-size: 14px;
  `;

  const closeBtn = document.createElement('button');
  closeBtn.textContent = '×';
  closeBtn.style.cssText = `
    background: none;
    border: none;
    color: #888;
    font-size: 20px;
    cursor: pointer;
    padding: 0;
    width: 20px;
    height: 20px;
  `;
  closeBtn.addEventListener('click', () => {
    logsPanel.style.display = 'none';
  });

  header.appendChild(title);
  header.appendChild(closeBtn);

  const content = document.createElement('div');
  content.id = 'argo-helper-logs-content';

  logsPanel.appendChild(header);
  logsPanel.appendChild(content);
  document.body.appendChild(logsPanel);
}

function updateFailingLogs() {
  if (!logsPanel) return;

  const content = document.getElementById('argo-helper-logs-content');
  if (!content) return;

  // Find failing resources
  const failingElements = document.querySelectorAll(
    '[class*="Degraded"], [class*="Failed"], [class*="Error"], [status="Failed"], [status="Degraded"]'
  );

  if (failingElements.length === 0) {
    logsPanel.style.display = 'none';
    return;
  }

  logsPanel.style.display = 'block';
  content.innerHTML = '';

  const failingResources = new Set();
  failingElements.forEach(el => {
    // Try to find the resource name
    const resourceName = el.textContent.trim() ||
                        el.getAttribute('aria-label') ||
                        el.closest('[class*="resource"]')?.textContent.trim();

    if (resourceName && resourceName.length < 200) {
      failingResources.add(resourceName);
    }
  });

  if (failingResources.size === 0) {
    logsPanel.style.display = 'none';
    return;
  }

  failingResources.forEach(resource => {
    const item = document.createElement('div');
    item.style.cssText = `
      padding: 8px;
      margin: 4px 0;
      background: #2a2a2a;
      border-left: 3px solid #f44336;
      border-radius: 4px;
      cursor: pointer;
      word-break: break-word;
    `;
    item.textContent = resource;

    item.addEventListener('click', () => {
      // Try to find and click the logs button for this resource
      const buttons = Array.from(document.querySelectorAll('button'));
      const logsBtn = buttons.find(btn =>
        btn.textContent.toLowerCase().includes('log') &&
        btn.closest('[class*="resource"]')?.textContent.includes(resource)
      );
      if (logsBtn) {
        logsBtn.click();
      }
    });

    content.appendChild(item);
  });
}

// LETTER NAVIGATION
let letterNavObserver = null;
let letterOverlays = [];

function enableLetterNavigation() {
  addLetterOverlays();

  letterNavObserver = new MutationObserver(() => {
    addLetterOverlays();
  });

  letterNavObserver.observe(document.body, {
    childList: true,
    subtree: true
  });

  document.addEventListener('keydown', handleLetterNavigation);
  console.log('[Argo CD Helper] Letter navigation enabled');
}

function disableLetterNavigation() {
  if (letterNavObserver) {
    letterNavObserver.disconnect();
    letterNavObserver = null;
  }
  document.removeEventListener('keydown', handleLetterNavigation);
  removeLetterOverlays();
  console.log('[Argo CD Helper] Letter navigation disabled');
}

function addLetterOverlays() {
  // Only add on application detail pages (where resources are listed)
  if (!window.location.pathname.includes('/applications/')) return;

  removeLetterOverlays();

  // Find resource items
  const resourceItems = document.querySelectorAll(
    '[class*="resource-node"], [class*="resource-item"], [class*="resource-row"]'
  );

  if (resourceItems.length === 0) return;

  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

  resourceItems.forEach((item, index) => {
    if (index >= letters.length) return;

    const letter = letters[index];
    const overlay = document.createElement('div');
    overlay.className = 'argo-helper-letter-overlay';
    overlay.textContent = letter;
    overlay.style.cssText = `
      position: absolute;
      top: 4px;
      left: 4px;
      background: #2196F3;
      color: white;
      width: 24px;
      height: 24px;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: bold;
      font-size: 14px;
      z-index: 100;
      pointer-events: none;
      box-shadow: 0 2px 4px rgba(0,0,0,0.3);
    `;

    // Make parent position relative if it's not already positioned
    const position = window.getComputedStyle(item).position;
    if (position === 'static') {
      item.style.position = 'relative';
    }

    item.appendChild(overlay);
    letterOverlays.push({ letter, element: item, overlay });
  });
}

function removeLetterOverlays() {
  letterOverlays.forEach(({ overlay }) => overlay.remove());
  letterOverlays = [];
}

function handleLetterNavigation(e) {
  // Only handle single letter keys (A-Z)
  if (e.key.length !== 1 || !e.key.match(/[a-z]/i)) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  // Don't interfere with typing in inputs
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

  const letter = e.key.toUpperCase();
  const match = letterOverlays.find(item => item.letter === letter);

  if (match) {
    e.preventDefault();
    match.element.click();
    match.element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    console.log(`[Argo CD Helper] Navigated to resource ${letter}`);
  }
}

// CUSTOM ACTION SEQUENCES
let customActionsEnabled = false;

function enableCustomActions() {
  customActionsEnabled = true;
  document.addEventListener('keydown', handleCustomActionShortcut);
  console.log('[Argo CD Helper] Custom actions enabled');
}

function disableCustomActions() {
  customActionsEnabled = false;
  document.removeEventListener('keydown', handleCustomActionShortcut);
  console.log('[Argo CD Helper] Custom actions disabled');
}

function handleCustomActionShortcut(e) {
  // Ctrl/Cmd + Shift + X to trigger custom action for current app
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'X') {
    e.preventDefault();
    executeCustomActionForCurrentApp();
  }
}

function getCurrentAppName() {
  // Extract app name from URL or page
  const urlMatch = window.location.pathname.match(/\/applications\/([^\/]+)/);
  if (urlMatch) {
    return urlMatch[1];
  }

  // Try to find from page title or heading
  const heading = document.querySelector('h1, h2');
  if (heading) {
    return heading.textContent.trim();
  }

  return null;
}

async function executeCustomActionForCurrentApp() {
  const appName = getCurrentAppName();
  if (!appName) {
    showNotification('Cannot determine current application', 'error');
    return;
  }

  const sequence = customActionSequences[appName];
  if (!sequence || !sequence.actions || sequence.actions.length === 0) {
    showNotification(`No custom action sequence defined for "${appName}"`, 'info');
    showConfigPrompt(appName);
    return;
  }

  showNotification(`Executing custom sequence for "${appName}"...`, 'info');
  console.log(`[Argo CD Helper] Executing custom sequence for ${appName}:`, sequence.actions);

  for (const action of sequence.actions) {
    await executeAction(action);
    await sleep(500); // Wait between actions
  }

  showNotification('Custom sequence completed!', 'success');
}

async function executeAction(action) {
  console.log('[Argo CD Helper] Executing action:', action);

  switch (action.type) {
    case 'delete_resource':
      await deleteResource(action.resourceName, action.resourceKind);
      break;

    case 'sync_app':
      await syncApplication();
      break;

    case 'click_button':
      clickButton(action.buttonText);
      break;

    case 'navigate':
      if (action.path) {
        window.location.href = action.path;
        await sleep(1000); // Wait for navigation
      }
      break;

    case 'wait':
      await sleep(action.duration || 1000);
      break;
  }
}

async function deleteResource(resourceName, resourceKind) {
  // Navigate to the resource if we're not already there
  const resourceElements = Array.from(document.querySelectorAll('[class*="resource"]'));
  const resourceEl = resourceElements.find(el =>
    el.textContent.includes(resourceName) &&
    (!resourceKind || el.textContent.includes(resourceKind))
  );

  if (resourceEl) {
    resourceEl.click();
    await sleep(500);
  }

  // Find and click delete button
  const deleteBtn = findButtonByText('delete');
  if (deleteBtn) {
    deleteBtn.click();
    await sleep(300);

    // Auto-delete will handle the confirmation if enabled
    // Otherwise we need to fill it manually
    if (!settings.autoDelete) {
      const input = document.querySelector('input[type="text"]');
      if (input) {
        const confirmText = resourceName;
        input.value = confirmText;
        input.dispatchEvent(new Event('input', { bubbles: true }));

        await sleep(200);
        const confirmBtn = findButtonByText('delete');
        if (confirmBtn) {
          confirmBtn.click();
        }
      }
    }
  }
}

async function syncApplication() {
  const syncBtn = findButtonByText('sync');
  if (syncBtn) {
    syncBtn.click();
    await sleep(500);

    // Click synchronize button if it appears
    const synchronizeBtn = findButtonByText('synchronize');
    if (synchronizeBtn) {
      synchronizeBtn.click();
    }
  }
}

function clickButton(buttonText) {
  const btn = findButtonByText(buttonText);
  if (btn) {
    btn.click();
  }
}

function findButtonByText(text) {
  const buttons = Array.from(document.querySelectorAll('button'));
  return buttons.find(btn => btn.textContent.toLowerCase().includes(text.toLowerCase()));
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: ${type === 'error' ? '#f44336' : type === 'success' ? '#4caf50' : '#2196F3'};
    color: white;
    padding: 12px 20px;
    border-radius: 4px;
    z-index: 10001;
    font-family: sans-serif;
    font-size: 14px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    animation: slideIn 0.3s ease-out;
  `;
  notification.textContent = message;

  // Add animation
  const style = document.createElement('style');
  style.textContent = `
    @keyframes slideIn {
      from {
        transform: translateX(400px);
        opacity: 0;
      }
      to {
        transform: translateX(0);
        opacity: 1;
      }
    }
  `;
  document.head.appendChild(style);

  document.body.appendChild(notification);

  setTimeout(() => {
    notification.style.transition = 'opacity 0.3s';
    notification.style.opacity = '0';
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

function showConfigPrompt(appName) {
  // Send message to open sidebar and show config for this app
  chrome.runtime.sendMessage({
    type: 'openCustomActionConfig',
    appName: appName
  });
}

// Initialize
loadSettings();
notifyArgoDetection();

// Re-check for Argo CD on navigation
let lastUrl = location.href;
new MutationObserver(() => {
  const url = location.href;
  if (url !== lastUrl) {
    lastUrl = url;
    notifyArgoDetection();

    // Update letter overlays on navigation
    if (settings.letterNavigation) {
      setTimeout(() => addLetterOverlays(), 500);
    }
  }
}).observe(document, { subtree: true, childList: true });
