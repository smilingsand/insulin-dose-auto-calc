import '@testing-library/jest-dom/vitest'
import './i18n'
import i18n from './i18n'
import { afterEach, beforeEach } from 'vitest'

// 测试固定用英文，避免受运行环境语言影响
beforeEach(() => i18n.changeLanguage('en'))
afterEach(() => localStorage.clear())

// jsdom 未实现 scrollTo
window.scrollTo = () => {}
