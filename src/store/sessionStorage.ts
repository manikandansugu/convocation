// Named adapter avoids CommonJS default-import wrapping in Vite.
export const sessionStorageAdapter = {
  async getItem(key: string): Promise<string | null> {
    return window.sessionStorage.getItem(key)
  },
  async setItem(key: string, value: string): Promise<void> {
    window.sessionStorage.setItem(key, value)
  },
  async removeItem(key: string): Promise<void> {
    window.sessionStorage.removeItem(key)
  },
}
