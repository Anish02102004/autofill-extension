document.addEventListener('DOMContentLoaded', function() {
  // Tab switching
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const tabId = tab.dataset.tab;
      
      // Update active tab button
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      
      // Show active tab content
      document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
      });
      document.getElementById(`${tabId}-tab`).classList.add('active');
      
      // Load profiles if profiles tab is active
      if (tabId === 'profiles') {
        loadProfiles();
      }
    });
  });

  // Load saved data into form
  loadSavedData();

  // Save form data
  document.getElementById('details-form').addEventListener('submit', function(e) {
    e.preventDefault();
    saveFormData();
  });

  // Clear form
  document.getElementById('clear-btn').addEventListener('click', function() {
    document.getElementById('details-form').reset();
  });

  // Auto-fill current page
  document.getElementById('autofill-current').addEventListener('click', function() {
    chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
      chrome.tabs.sendMessage(tabs[0].id, {action: 'autofill'});
      showStatus('Attempting to auto-fill form...');
    });
  });

  // Export profiles
  document.getElementById('export-btn').addEventListener('click', exportProfiles);

  // Import profiles
  document.getElementById('import-btn').addEventListener('click', function() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = function(e) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = function(e) {
        try {
          const data = JSON.parse(e.target.result);
          chrome.storage.local.set({profiles: data}, function() {
            showStatus('Profiles imported successfully!');
            loadProfiles();
          });
        } catch (error) {
          showStatus('Error importing file', true);
        }
      };
      reader.readAsText(file);
    };
    input.click();
  });

  // Reset all data
  document.getElementById('reset-btn').addEventListener('click', function() {
    if (confirm('Are you sure you want to reset all data? This cannot be undone.')) {
      chrome.storage.local.clear(function() {
        showStatus('All data reset successfully');
        loadProfiles();
        document.getElementById('details-form').reset();
      });
    }
  });

  // Load settings
  loadSettings();
});

function loadSavedData() {
  chrome.storage.local.get(['currentProfile'], function(result) {
    if (result.currentProfile) {
      const data = result.currentProfile;
      Object.keys(data).forEach(key => {
        const input = document.getElementById(key);
        if (input) {
          input.value = data[key] || '';
        }
      });
    }
  });
}

function saveFormData() {
  const formData = {
    profileName: document.getElementById('profileName').value || 'Untitled Profile',
    fullName: document.getElementById('fullName').value,
    firstName: document.getElementById('firstName').value,
    lastName: document.getElementById('lastName').value,
    dob: document.getElementById('dob').value,
    fatherName: document.getElementById('fatherName').value,
    email: document.getElementById('email').value,
    phone: document.getElementById('phone').value,
    address: document.getElementById('address').value,
    city: document.getElementById('city').value,
    state: document.getElementById('state').value,
    zip: document.getElementById('zip').value,
    country: document.getElementById('country').value,
    cardName: document.getElementById('cardName').value,
    cardNumber: document.getElementById('cardNumber').value,
    cardExpiry: document.getElementById('cardExpiry').value,
    cardCvv: document.getElementById('cardCvv').value
  };

  chrome.storage.local.get(['profiles'], function(result) {
    const profiles = result.profiles || [];
    profiles.push(formData);
    
    chrome.storage.local.set({
      profiles: profiles,
      currentProfile: formData
    }, function() {
      showStatus('Profile saved successfully!');
      loadProfiles();
    });
  });
}

function loadProfiles() {
  chrome.storage.local.get(['profiles'], function(result) {
    const profiles = result.profiles || [];
    const container = document.getElementById('profiles-list');
    
    if (profiles.length === 0) {
      container.innerHTML = '<p class="no-profiles">No saved profiles yet.</p>';
      return;
    }
    
    container.innerHTML = profiles.map((profile, index) => `
      <div class="profile-item">
        <div class="profile-header">
          <span class="profile-name">${profile.profileName}</span>
          <div class="profile-actions">
            <button class="action-btn btn-secondary" onclick="useProfile(${index})">Use</button>
            <button class="action-btn btn-primary" onclick="fillWithProfile(${index})">Fill</button>
            <button class="action-btn btn-danger" onclick="deleteProfile(${index})">Delete</button>
          </div>
        </div>
        <div class="profile-details">
          ${profile.fullName || (profile.firstName + ' ' + profile.lastName)} • ${profile.email}<br>
          ${profile.dob ? 'DOB: ' + formatDate(profile.dob) + ' • ' : ''}
          ${profile.fatherName ? 'Father: ' + profile.fatherName + ' • ' : ''}
          ${profile.phone ? 'Phone: ' + profile.phone + ' • ' : ''}
          ${profile.city ? profile.city + ', ' : ''}${profile.country || ''}
        </div>
      </div>
    `).join('');
  });
}

function formatDate(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function useProfile(index) {
  chrome.storage.local.get(['profiles'], function(result) {
    const profile = result.profiles[index];
    Object.keys(profile).forEach(key => {
      const input = document.getElementById(key);
      if (input) {
        input.value = profile[key] || '';
      }
    });
    showStatus('Profile loaded into form');
  });
}

function fillWithProfile(index) {
  chrome.storage.local.get(['profiles'], function(result) {
    const profile = result.profiles[index];
    chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
      chrome.tabs.sendMessage(tabs[0].id, {
        action: 'fillWithProfile',
        profile: profile
      });
      showStatus('Profile sent for auto-fill');
    });
  });
}

function deleteProfile(index) {
  chrome.storage.local.get(['profiles'], function(result) {
    const profiles = result.profiles;
    profiles.splice(index, 1);
    chrome.storage.local.set({profiles: profiles}, function() {
      showStatus('Profile deleted');
      loadProfiles();
    });
  });
}

function exportProfiles() {
  chrome.storage.local.get(['profiles'], function(result) {
    const dataStr = JSON.stringify(result.profiles || [], null, 2);
    const dataBlob = new Blob([dataStr], {type: 'application/json'});
    
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'form-profiles.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    showStatus('Profiles exported successfully!');
  });
}

function loadSettings() {
  chrome.storage.local.get(['settings'], function(result) {
    const settings = result.settings || {};
    document.getElementById('auto-detect').checked = settings.autoDetect || false;
    document.getElementById('ask-confirm').checked = settings.askConfirm || false;
    document.getElementById('fill-delay').value = settings.fillDelay || 100;
  });

  // Save settings on change
  document.getElementById('auto-detect').addEventListener('change', saveSettings);
  document.getElementById('ask-confirm').addEventListener('change', saveSettings);
  document.getElementById('fill-delay').addEventListener('change', saveSettings);
}

function saveSettings() {
  const settings = {
    autoDetect: document.getElementById('auto-detect').checked,
    askConfirm: document.getElementById('ask-confirm').checked,
    fillDelay: parseInt(document.getElementById('fill-delay').value) || 100
  };
  
  chrome.storage.local.set({settings: settings}, function() {
    showStatus('Settings saved');
  });
}

function showStatus(message, isError = false) {
  const statusEl = document.getElementById('status-message');
  statusEl.textContent = message;
  statusEl.style.background = isError ? '#dc3545' : '#28a745';
  statusEl.style.display = 'block';
  
  setTimeout(() => {
    statusEl.style.display = 'none';
  }, 3000);
}

// Make functions available globally
window.useProfile = useProfile;
window.fillWithProfile = fillWithProfile;
window.deleteProfile = deleteProfile;
window.formatDate = formatDate;