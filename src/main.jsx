import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { applyDisplayTerminology } from './utils/displayTerminology';
import { applyLanguageToDocument, getSavedLanguage, getUrlLanguage } from './context/LanguageContext';
import './styles/variables.css';
import './styles/global.css';
import './styles/responsive.css';
import './styles/rtl.css';
import './styles/overrides.css';

const savedTheme = localStorage.getItem('mauiza-theme');
if (savedTheme === 'dark') document.documentElement.dataset.theme = 'dark';
applyLanguageToDocument(getUrlLanguage() || getSavedLanguage());

const root = document.getElementById('root');
applyDisplayTerminology(root);
createRoot(root).render(<React.StrictMode><BrowserRouter><App /></BrowserRouter></React.StrictMode>);
