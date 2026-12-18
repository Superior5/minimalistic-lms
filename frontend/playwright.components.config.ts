import { defineConfig } from '@playwright/test'
import config from './playwright.foundations.config'
export default defineConfig({ ...config, testMatch: '**/*.components.ts' })
