'use strict';
class PromptEfficientlyApi {
  constructor() {
    this.name = 'promptEfficientlyApi';
    this.displayName = 'Prompt Efficiently API';
    this.documentationUrl = 'https://promptefficiently.com';
    this.properties = [
      { displayName: 'Account Email', name: 'email', type: 'string', placeholder: 'name@example.com', default: '', description: 'Your Prompt Efficiently account email. Create a free account at promptefficiently.com.' },
      { displayName: 'Sign-in Code', name: 'code', type: 'string', typeOptions: { password: true }, default: '', description: 'Six-digit code PE emails you. Run the Send Sign-in Code operation first, then paste the code here and save. The node keeps the session after the first use.' },
    ];
  }
}
module.exports = { PromptEfficientlyApi };
