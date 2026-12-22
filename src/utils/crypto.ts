// Note: the former `tokenCrypto` helper (base64 "obfuscation" of tokens kept in
// localStorage) was removed together with the localStorage token transport.
// Tokens now live in httpOnly cookies and never pass through JavaScript.

// Additional encryption utilities
export const crypto = {
  // Generate random string
  generateRandomString(length: number = 32): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  },
  
  // Hash string (for non-password data)
  async hashString(str: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(str);
    
    // Check if we're in a browser environment
    if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    } else {
      // Fallback for server-side
      // Note: This is a simple hash for server compatibility
      // In production, use Node.js crypto module
      let hash = 0;
      for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // Convert to 32bit integer
      }
      return Math.abs(hash).toString(16);
    }
  },
  
  // Create secure token
  createSecureToken(): string {
    return `${this.generateRandomString(16)}-${Date.now()}-${this.generateRandomString(16)}`;
  }
};
