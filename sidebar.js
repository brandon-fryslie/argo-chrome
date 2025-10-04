// Sidebar control script for Argo CD Helper

let currentSettings = {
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

let customActionSequences = {};

// DOM elements
const toggles = {
  autoDelete: document.getElementById('autoDelete'),
  quickSync: document.getElementById('quickSync'),
  autoRefresh: document.getElementById('autoRefresh'),
  highlightOutOfSync: document.getElementById('highlightOutOfSync'),
  compactView: document.getElementById('compactView'),
  copyResourceNames: document.getElementById('copyResourceNames'),
  showFailingLogs: document.getElementById('showFailingLogs'),
  letterNavigation: document.getElementById('letterNavigation'),
  customActions: document.getElementById('customActions')
};

const statusIndicator = document.getElementById('argoDetected');
const customActionsConfig = document.getElementById('customActionsConfig');
const appNameInput = document.getElementById('appNameInput');
const actionsContainer = document.getElementById('actionsContainer');
const addActionBtn = document.getElementById('addActionBtn');
const saveSequenceBtn = document.getElementById('saveSequenceBtn');
const deleteSequenceBtn = document.getElementById('deleteSequenceBtn');
const savedSequencesList = document.getElementById('savedSequencesList');

// Load current settings
async function loadSettings() {
  const result = await chrome.storage.sync.get(['settings', 'customActionSequences']);
  if (result.settings) {
    currentSettings = result.settings;
    updateUI();
  }
  if (result.customActionSequences) {
    customActionSequences = result.customActionSequences;
    updateSavedSequencesList();
  }
}

// Update UI to reflect current settings
function updateUI() {
  Object.keys(toggles).forEach(key => {
    if (toggles[key]) {
      toggles[key].checked = currentSettings[key];
    }
  });

  // Show/hide custom actions config
  if (currentSettings.customActions) {
    customActionsConfig.style.display = 'block';
  } else {
    customActionsConfig.style.display = 'none';
  }
}

// Save settings
async function saveSettings(settingKey, value) {
  currentSettings[settingKey] = value;
  await chrome.storage.sync.set({ settings: currentSettings });
  console.log(`[Argo CD Helper] Setting updated: ${settingKey} = ${value}`);

  // Update UI visibility
  updateUI();
}

// Set up event listeners for toggles
Object.keys(toggles).forEach(key => {
  if (toggles[key]) {
    toggles[key].addEventListener('change', (e) => {
      saveSettings(key, e.target.checked);
    });
  }
});

// Update Argo CD detection status
function updateArgoStatus(detected) {
  if (detected) {
    statusIndicator.classList.add('detected');
    statusIndicator.querySelector('.dot').style.backgroundColor = '#4caf50';
    statusIndicator.querySelector('.text').textContent = 'Argo CD detected';
  } else {
    statusIndicator.classList.remove('detected');
    statusIndicator.querySelector('.dot').style.backgroundColor = '#9e9e9e';
    statusIndicator.querySelector('.text').textContent = 'Argo CD not detected';
  }
}

// Check if current tab is Argo CD
async function checkArgoCD() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.url) {
      const isArgoUrl = tab.url.includes('argocd') ||
                        tab.url.includes('argoproj') ||
                        tab.url.match(/:\d+\/applications/);

      // Also send message to content script to check
      chrome.tabs.sendMessage(tab.id, { type: 'checkArgo' }, (response) => {
        if (chrome.runtime.lastError) {
          // Tab might not have content script yet
          updateArgoStatus(isArgoUrl);
        } else if (response) {
          updateArgoStatus(response.detected || isArgoUrl);
        }
      });

      // Update immediately based on URL
      updateArgoStatus(isArgoUrl);
    }
  } catch (error) {
    console.error('[Argo CD Helper] Error checking Argo CD:', error);
  }
}

// Listen for messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'argoDetected') {
    updateArgoStatus(message.detected);
  }

  if (message.type === 'openCustomActionConfig') {
    // Open sidebar and load config for specific app
    appNameInput.value = message.appName;
    loadSequenceForApp(message.appName);
    currentSettings.customActions = true;
    toggles.customActions.checked = true;
    saveSettings('customActions', true);
  }
});

// CUSTOM ACTION SEQUENCES UI

function createActionElement(action = {}) {
  const actionDiv = document.createElement('div');
  actionDiv.className = 'action-item';

  const typeSelect = document.createElement('select');
  typeSelect.className = 'action-type-select';
  typeSelect.innerHTML = `
    <option value="delete_resource" ${action.type === 'delete_resource' ? 'selected' : ''}>Delete Resource</option>
    <option value="sync_app" ${action.type === 'sync_app' ? 'selected' : ''}>Sync Application</option>
    <option value="click_button" ${action.type === 'click_button' ? 'selected' : ''}>Click Button</option>
    <option value="wait" ${action.type === 'wait' ? 'selected' : ''}>Wait</option>
  `;

  const paramsDiv = document.createElement('div');
  paramsDiv.className = 'action-params';

  const updateParams = () => {
    const type = typeSelect.value;
    paramsDiv.innerHTML = '';

    if (type === 'delete_resource') {
      paramsDiv.innerHTML = `
        <input type="text" placeholder="Resource name" value="${action.resourceName || ''}" class="param-resourceName">
        <input type="text" placeholder="Resource kind (optional)" value="${action.resourceKind || ''}" class="param-resourceKind">
      `;
    } else if (type === 'click_button') {
      paramsDiv.innerHTML = `
        <input type="text" placeholder="Button text" value="${action.buttonText || ''}" class="param-buttonText">
      `;
    } else if (type === 'wait') {
      paramsDiv.innerHTML = `
        <input type="number" placeholder="Duration (ms)" value="${action.duration || 1000}" class="param-duration">
      `;
    }
  };

  typeSelect.addEventListener('change', updateParams);
  updateParams();

  const removeBtn = document.createElement('button');
  removeBtn.textContent = '×';
  removeBtn.className = 'btn btn-remove';
  removeBtn.addEventListener('click', () => actionDiv.remove());

  actionDiv.appendChild(typeSelect);
  actionDiv.appendChild(paramsDiv);
  actionDiv.appendChild(removeBtn);

  return actionDiv;
}

addActionBtn.addEventListener('click', () => {
  const actionEl = createActionElement();
  actionsContainer.appendChild(actionEl);
});

saveSequenceBtn.addEventListener('click', async () => {
  const appName = appNameInput.value.trim();
  if (!appName) {
    alert('Please enter an application name');
    return;
  }

  const actions = [];
  const actionItems = actionsContainer.querySelectorAll('.action-item');

  actionItems.forEach(item => {
    const type = item.querySelector('.action-type-select').value;
    const action = { type };

    if (type === 'delete_resource') {
      action.resourceName = item.querySelector('.param-resourceName')?.value || '';
      action.resourceKind = item.querySelector('.param-resourceKind')?.value || '';
    } else if (type === 'click_button') {
      action.buttonText = item.querySelector('.param-buttonText')?.value || '';
    } else if (type === 'wait') {
      action.duration = parseInt(item.querySelector('.param-duration')?.value || '1000');
    }

    actions.push(action);
  });

  customActionSequences[appName] = { actions };
  await chrome.storage.sync.set({ customActionSequences });

  alert(`Saved action sequence for "${appName}"`);
  updateSavedSequencesList();
});

deleteSequenceBtn.addEventListener('click', async () => {
  const appName = appNameInput.value.trim();
  if (!appName) {
    alert('Please enter an application name');
    return;
  }

  if (confirm(`Delete action sequence for "${appName}"?`)) {
    delete customActionSequences[appName];
    await chrome.storage.sync.set({ customActionSequences });
    appNameInput.value = '';
    actionsContainer.innerHTML = '';
    updateSavedSequencesList();
  }
});

function loadSequenceForApp(appName) {
  const sequence = customActionSequences[appName];
  actionsContainer.innerHTML = '';

  if (sequence && sequence.actions) {
    sequence.actions.forEach(action => {
      const actionEl = createActionElement(action);
      actionsContainer.appendChild(actionEl);
    });
  }
}

function updateSavedSequencesList() {
  savedSequencesList.innerHTML = '';

  Object.keys(customActionSequences).forEach(appName => {
    const item = document.createElement('div');
    item.className = 'saved-sequence-item';
    item.textContent = appName;
    item.addEventListener('click', () => {
      appNameInput.value = appName;
      loadSequenceForApp(appName);
    });
    savedSequencesList.appendChild(item);
  });

  if (Object.keys(customActionSequences).length === 0) {
    savedSequencesList.innerHTML = '<div class="empty-state">No sequences saved yet</div>';
  }
}

// Initialize
loadSettings();
checkArgoCD();

// Re-check when sidebar becomes visible
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    checkArgoCD();
    loadSettings();
  }
});

// Periodic check for Argo CD
setInterval(checkArgoCD, 2000);
