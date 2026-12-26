import type { ThemeConfig } from './types'

export const themeConfig: ThemeConfig = {
  // SITE INFO ///////////////////////////////////////////////////////////////////////////////////////////
  site: {
    website: 'https://blog.nipw.cn/', // Site domain
    title: '柠檬味IPW 博客', // Site title
    author: 'LEMONIPW项目组', // Author name
    description: '柠檬味IPW（Lemon IPW）项目博客：分布式站点测试平台的开发进展、版本变更与技术文章。', // Site description
    language: 'zh-CN', // Default language
    // Public Uptime Kuma status page URL (e.g. 'https://status.example.com/status/default').
    // Leave empty to hide the status widget.
    uptimeKumaUrl: 'https://status.wsmdn.top/status/default',
    // Optional external Cloudflare Worker URL for the status API proxy.
    // Leave empty when the blog itself is deployed on the unified Cloudflare Worker
    // (wrangler.toml + worker/index.js), which serves /status-api on the same origin.
    uptimeKumaWorkerUrl: ''
  },

  // GENERAL SETTINGS ////////////////////////////////////////////////////////////////////////////////////
  general: {
    contentWidth: '35rem', // Content area width
    centeredLayout: true, // Use centered layout (false for left-aligned)
    themeToggle: false, // Show theme toggle button (uses system theme by default)
    postListDottedDivider: false, // Show dotted divider in post list
    footer: true, // Show footer
    fadeAnimation: true // Enable fade animations
  },

  // DATE SETTINGS ///////////////////////////////////////////////////////////////////////////////////////
  date: {
    dateFormat: 'YYYY-MM-DD', // Date format: YYYY-MM-DD, MM-DD-YYYY, DD-MM-YYYY, MONTH DAY YYYY, DAY MONTH YYYY
    dateSeparator: '.', // Date separator: . - / (except for MONTH DAY YYYY and DAY MONTH YYYY)
    dateOnRight: true // Date position in post list (true for right, false for left)
  },

  // POST SETTINGS ///////////////////////////////////////////////////////////////////////////////////////
  post: {
    readingTime: false, // Show reading time in posts
    toc: true, // Show table of contents (when there is enough page width)
    imageViewer: true, // Enable image viewer
    copyCode: true, // Enable copy button in code blocks
    linkCard: true, // Enable link card
    katex: true // Enable KaTeX math rendering
  }
}
