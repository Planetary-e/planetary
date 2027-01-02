// Presentation only. The node independently enforces every permission.
export const windows=typeof navigator!=='undefined'&&navigator.userAgent.includes('Windows NT')
export const computer=windows?'PC':'Mac'
