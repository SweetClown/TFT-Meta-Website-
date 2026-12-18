if (process.env.NODE_ENV !== 'production') {
  throw new Error('NODE_ENV must be production for start:production')
}

await import('./index.js')
