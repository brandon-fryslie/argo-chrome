// Background service worker for Argo CD Helper

// Initialize extension
chrome.runtime.onInstalled.addListener(() => {
  console.log('Argo CD Helper installed');

  // Set default settings
  chrome.storage.sync.get(['settings'], (result) => {
    if (!result.settings) {
      const defaultSettings = {
        autoDelete: false,
        quickSync: false,
        autoRefresh: false,
        highlightOutOfSync: false,
        compactView: false
      };
      chrome.storage.sync.set({ settings: defaultSettings });
    }
  });
});

// Handle messages from content script and sidebar
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'argoDetected') {
    // Forward to sidebar if needed
    chrome.runtime.sendMessage({ type: 'argoDetected', detected: message.detected });
  }

  if (message.type === 'getSettings') {
    chrome.storage.sync.get(['settings'], (result) => {
      sendResponse(result.settings);
    });
    return true; // Keep channel open for async response
  }

  if (message.type === 'updateSettings') {
    chrome.storage.sync.set({ settings: message.settings }, () => {
      sendResponse({ success: true });
    });
    return true;
  }
});

// Handle extension icon click - open sidebar
chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ tabId: tab.id });
});

// Optional: Auto-open sidebar on Argo CD pages
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    const isArgoUrl = tab.url.includes('argocd') ||
                      tab.url.includes('argoproj') ||
                      tab.url.match(/:\d+\/applications/); // Common Argo CD port patterns

    if (isArgoUrl) {
      // Optionally auto-open sidebar on Argo CD pages
      // chrome.sidePanel.open({ tabId: tabId });
    }
  }
});
