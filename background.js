// Simple background service worker for Chrome Manifest v3
console.log('Form Autofill background service worker started');

// Listen for extension installation
chrome.runtime.onInstalled.addListener(() => {
  console.log('Form Autofill extension installed');
  
  // Initialize storage with default settings
  chrome.storage.local.get(['settings', 'profiles']).then((result) => {
    if (!result.settings) {
      chrome.storage.local.set({
        settings: {
          autoDetect: false,
          askConfirm: true,
          fillDelay: 100
        }
      });
    }
    
    if (!result.profiles) {
      chrome.storage.local.set({
        profiles: []
      });
    }
  }).catch((error) => {
    console.error('Error initializing storage:', error);
  });
});