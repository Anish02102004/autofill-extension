// Listen for messages from popup
chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
  if (request.action === 'autofill') {
    autoFillForms();
  } else if (request.action === 'fillWithProfile') {
    fillFormWithProfile(request.profile);
  }
  sendResponse({status: 'success'});
  return true;
});

function autoFillForms() {
  // Try to get saved profile first
  chrome.storage.local.get(['currentProfile'], function(result) {
    if (result.currentProfile) {
      fillFormWithProfile(result.currentProfile);
    } else {
      // If no profile, prompt user
      alert('No profile found. Please save a profile first from the extension popup.');
    }
  });
}

function fillFormWithProfile(profile) {
  const fieldMappings = {
    fullName: ['fullname', 'name', 'full-name', 'complete-name', 'full_name'],
    firstName: ['firstname', 'fname', 'given-name', 'firstName', 'first_name', 'givenname'],
    lastName: ['lastname', 'lname', 'family-name', 'lastName', 'last_name', 'surname', 'familyname'],
    dob: ['dob', 'dateofbirth', 'birthdate', 'birth-date', 'date-of-birth', 'birth_day', 'birthday'],
    fatherName: ['fathername', 'father-name', 'father_name', 'father', 'parentname', 'parent-name'],
    email: ['email', 'e-mail', 'mail', 'username', 'user-email'],
    phone: ['phone', 'mobile', 'tel', 'telephone', 'phone-number', 'mobile-number', 'contact-number'],
    address: ['address', 'street', 'street-address', 'home-address', 'residential-address'],
    city: ['city', 'town', 'city-town', 'locality'],
    state: ['state', 'province', 'region', 'county'],
    zip: ['zip', 'postal', 'postal-code', 'zipcode', 'pincode'],
    country: ['country', 'country-code', 'nation'],
    cardName: ['cardname', 'ccname', 'card-name', 'cc-name', 'cardholder', 'card-holder'],
    cardNumber: ['cardnumber', 'ccnumber', 'card-number', 'cc-number', 'credit-card', 'creditcard'],
    cardExpiry: ['cardexpiry', 'ccexpiry', 'expiry', 'exp-date', 'expiration', 'expiration-date'],
    cardCvv: ['cardcvv', 'cccvv', 'cvv', 'cvc', 'security-code', 'card-security-code']
  };

  // Fill each field
  Object.keys(fieldMappings).forEach(fieldKey => {
    if (profile[fieldKey]) {
      const value = profile[fieldKey];
      fieldMappings[fieldKey].forEach(name => {
        fillField(name, value);
      });
    }
  });

  // Also try to fill based on input type
  fillByInputType(profile);
}

function fillField(name, value) {
  // Try by name attribute (case insensitive)
  let selectors = [
    `input[name*="${name}" i]`,
    `input[id*="${name}" i]`,
    `input[placeholder*="${name}" i]`,
    `input[aria-label*="${name}" i]`,
    `textarea[name*="${name}" i]`,
    `textarea[id*="${name}" i]`,
    `textarea[placeholder*="${name}" i]`,
    `textarea[aria-label*="${name}" i]`,
    `select[name*="${name}" i]`,
    `select[id*="${name}" i]`
  ];

  selectors.forEach(selector => {
    try {
      const elements = document.querySelectorAll(selector);
      elements.forEach(element => {
        if (element.type !== 'hidden' && !element.disabled && !element.readOnly) {
          element.value = value;
          triggerEvents(element);
        }
      });
    } catch (e) {
      console.error('Error filling field:', e);
    }
  });
}

function fillByInputType(profile) {
  // Fill based on input type
  const typeMappings = {
    'email': profile.email,
    'tel': profile.phone,
    'date': profile.dob
  };

  Object.keys(typeMappings).forEach(type => {
    if (typeMappings[type]) {
      const inputs = document.querySelectorAll(`input[type="${type}"]`);
      inputs.forEach(input => {
        if (!input.value && !input.disabled && !input.readOnly) {
          input.value = typeMappings[type];
          triggerEvents(input);
        }
      });
    }
  });

  // Fill text inputs that look like name fields
  if (profile.fullName || profile.firstName || profile.lastName) {
    const textInputs = document.querySelectorAll('input[type="text"]');
    textInputs.forEach(input => {
      const id = input.id.toLowerCase();
      const name = input.name.toLowerCase();
      const placeholder = input.placeholder.toLowerCase();
      
      if (profile.fullName && (id.includes('name') || name.includes('name') || placeholder.includes('name'))) {
        if (!input.value && !input.disabled && !input.readOnly) {
          input.value = profile.fullName;
          triggerEvents(input);
        }
      }
    });
  }
}

function triggerEvents(element) {
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
  element.dispatchEvent(new Event('blur', { bubbles: true }));
}

// Also try to auto-fill on page load if enabled
chrome.storage.local.get(['settings'], function(result) {
  const settings = result.settings || {};
  if (settings.autoDetect) {
    setTimeout(() => {
      chrome.storage.local.get(['currentProfile'], function(result) {
        if (result.currentProfile) {
          if (!settings.askConfirm || confirm('Auto-fill form with saved profile?')) {
            fillFormWithProfile(result.currentProfile);
          }
        }
      });
    }, settings.fillDelay || 100);
  }
});

// Add context menu option
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "autofill-form",
    title: "Auto-fill Form",
    contexts: ["editable"]
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "autofill-form") {
    chrome.tabs.sendMessage(tab.id, {action: 'autofill'});
  }
});