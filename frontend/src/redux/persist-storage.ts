import createWebStorage from "redux-persist/lib/storage/createWebStorage"

const createNoopStorage = () => {
  return {
    getItem: () => Promise.resolve(null),
    setItem: (_key: string, value: string) => Promise.resolve(value),
    removeItem: () => Promise.resolve(),
  }
}

export const persistStorage =
  typeof window !== "undefined"
    ? createWebStorage("local")
    : createNoopStorage()
