import group1 from './pages/quay/routes.js';
import group2 from './pages/dich-vu/routes.js';
import group3 from './pages/quan-ly/routes.js';
import group4 from './pages/ky-thuat/routes.js';
import group5 from './pages/quan-tri/routes.js';
import group6 from './pages/demo/routes.js';
import soatVe from './pages/soat-ve/routes.jsx';
import { xinNghiPhep } from './pages/chung/routes.js';

export default [...group1, ...group2, ...group3, ...group4, ...group5, ...group6, ...soatVe, xinNghiPhep];
