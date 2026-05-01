const API_BASE = '';

let allGenres = [];
let allCountries = [];
let yearRange = { min_year: 1990, max_year: 2024 };
let currentMoviePage = 1;
let moviesPerPage = 20;
let selectedQualityGenres = [];
let selectedPreferenceGenres = [];
let currentMovieIndex = null;

let charts = {};

document.addEventListener('DOMContentLoaded', async function() {
    await initializeApp();
    setupEventListeners();
});

async function initializeApp() {
    try {
        [allGenres, allCountries, yearRange] = await Promise.all([
            fetch(`${API_BASE}/api/genres`).then(r => r.json()),
            fetch(`${API_BASE}/api/countries`).then(r => r.json()),
            fetch(`${API_BASE}/api/year-range`).then(r => r.json())
        ]);

        populateSelects();
        await loadMovieSelectForSimilar();
        await loadHomePage();
    } catch (error) {
        console.error('初始化失败:', error);
    }
}

function populateSelects() {
    const genreSelects = ['filter-genre', 'popular-genre'];
    genreSelects.forEach(id => {
        const select = document.getElementById(id);
        if (select) {
            allGenres.forEach(genre => {
                const option = document.createElement('option');
                option.value = genre;
                option.textContent = genre;
                select.appendChild(option);
            });
        }
    });

    const countrySelects = ['filter-country'];
    countrySelects.forEach(id => {
        const select = document.getElementById(id);
        if (select) {
            allCountries.forEach(country => {
                const option = document.createElement('option');
                option.value = country;
                option.textContent = country;
                select.appendChild(option);
            });
        }
    });

    const preferenceCountries = document.getElementById('preference-countries');
    if (preferenceCountries) {
        allCountries.forEach(country => {
            const option = document.createElement('option');
            option.value = country;
            option.textContent = country;
            preferenceCountries.appendChild(option);
        });
    }

    const startYearSelects = ['trend-start-year', 'genre-trend-start-year'];
    const endYearSelects = ['trend-end-year', 'genre-trend-end-year'];
    
    startYearSelects.forEach(id => {
        const select = document.getElementById(id);
        if (select) {
            for (let y = yearRange.min_year; y <= yearRange.max_year; y++) {
                const option = document.createElement('option');
                option.value = y;
                option.textContent = y;
                if (y === yearRange.min_year) option.selected = true;
                select.appendChild(option);
            }
        }
    });

    endYearSelects.forEach(id => {
        const select = document.getElementById(id);
        if (select) {
            for (let y = yearRange.min_year; y <= yearRange.max_year; y++) {
                const option = document.createElement('option');
                option.value = y;
                option.textContent = y;
                if (y === yearRange.max_year) option.selected = true;
                select.appendChild(option);
            }
        }
    });

    const preferenceGenres = document.getElementById('preference-genres');
    if (preferenceGenres) {
        allGenres.forEach(genre => {
            const tag = document.createElement('span');
            tag.className = 'tag';
            tag.textContent = genre;
            tag.dataset.genre = genre;
            tag.addEventListener('click', () => togglePreferenceGenre(genre, tag));
            preferenceGenres.appendChild(tag);
        });
    }

    const qualityFilterGenres = document.getElementById('quality-filter-genres');
    if (qualityFilterGenres) {
        allGenres.forEach(genre => {
            const tag = document.createElement('span');
            tag.className = 'tag';
            tag.textContent = genre;
            tag.dataset.genre = genre;
            tag.addEventListener('click', () => toggleQualityGenre(genre, tag));
            qualityFilterGenres.appendChild(tag);
        });
    }
}

function togglePreferenceGenre(genre, element) {
    const idx = selectedPreferenceGenres.indexOf(genre);
    if (idx > -1) {
        selectedPreferenceGenres.splice(idx, 1);
        element.classList.remove('selected');
    } else {
        selectedPreferenceGenres.push(genre);
        element.classList.add('selected');
    }
}

function toggleQualityGenre(genre, element) {
    const idx = selectedQualityGenres.indexOf(genre);
    if (idx > -1) {
        selectedQualityGenres.splice(idx, 1);
        element.classList.remove('selected');
    } else {
        selectedQualityGenres.push(genre);
        element.classList.add('selected');
    }
}

function setupEventListeners() {
    document.querySelectorAll('.sidebar .nav-link').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const page = this.dataset.page;
            switchPage(page);
        });
    });

    document.getElementById('btn-filter-movies').addEventListener('click', () => {
        currentMoviePage = 1;
        loadMovies();
    });
    document.getElementById('btn-get-similar').addEventListener('click', getSimilarMovies);
    document.getElementById('btn-get-preferences').addEventListener('click', getPreferenceRecommendations);
    document.getElementById('btn-get-popular').addEventListener('click', getPopularRecommendations);
    document.getElementById('btn-filter-quality').addEventListener('click', loadQualityMovies);
    document.getElementById('btn-compare-movies').addEventListener('click', compareMovies);
    document.getElementById('btn-get-year-trends').addEventListener('click', loadYearTrends);
    document.getElementById('btn-get-genre-trends').addEventListener('click', loadGenreTrends);
    document.getElementById('btn-culture-compare').addEventListener('click', compareRegions);
    document.getElementById('btn-find-similar').addEventListener('click', () => {
        if (currentMovieIndex !== null) {
            document.querySelector('[data-page="recommendation"]').click();
            const select = document.getElementById('similar-movie-select');
            select.value = currentMovieIndex;
            getSimilarMovies();
        }
    });
}

function switchPage(pageName) {
    document.querySelectorAll('.sidebar .nav-link').forEach(link => {
        link.classList.remove('active');
        if (link.dataset.page === pageName) {
            link.classList.add('active');
        }
    });

    document.querySelectorAll('.page-section').forEach(section => {
        section.classList.remove('active');
    });
    document.getElementById(`page-${pageName}`).classList.add('active');

    switch (pageName) {
        case 'home':
            loadHomePage();
            break;
        case 'movies':
            loadMovies();
            break;
        case 'recommendation':
            loadMovieSelectForSimilar();
            break;
        case 'quality':
            loadQualityMovies();
            loadQualityAnalysis();
            break;
        case 'trends':
            loadYearTrends();
            loadGenreGrowth();
            loadIndustryAnalysis();
            break;
        case 'culture':
            loadCultureAnalysis();
            break;
    }
}

async function loadHomePage() {
    try {
        const [stats, popularMovies, qualityDist, genreStats, regionDist] = await Promise.all([
            fetch(`${API_BASE}/api/stats`).then(r => r.json()),
            fetch(`${API_BASE}/api/recommend/popular?top_n=10`).then(r => r.json()),
            fetch(`${API_BASE}/api/quality/distribution`).then(r => r.json()),
            fetch(`${API_BASE}/api/trend/genre-rating-correlation`).then(r => r.json()),
            fetch(`${API_BASE}/api/culture/regional-distribution`).then(r => r.json())
        ]);

        document.getElementById('stat-total-movies').textContent = stats.total_movies;
        document.getElementById('stat-avg-rating').textContent = stats.avg_rating;
        document.getElementById('stat-genres').textContent = stats.total_genres;
        document.getElementById('stat-countries').textContent = stats.total_countries;

        const popularHtml = popularMovies.map((movie, idx) => `
            <div class="movie-card" onclick="showMovieDetail(${idx})">
                <div class="d-flex justify-content-between align-items-center">
                    <div>
                        <div class="movie-title">${idx + 1}. ${movie.电影名称}</div>
                        <div class="movie-info">
                            <span class="badge bg-secondary">${movie.类型 || 'N/A'}</span>
                            <span class="ms-2">${movie.制片国家 || 'N/A'}</span>
                        </div>
                    </div>
                    <span class="rating-badge">${movie.评分}</span>
                </div>
            </div>
        `).join('');
        document.getElementById('home-popular-movies').innerHTML = popularHtml;

        renderQualityDistChart(qualityDist);
        renderGenreRatingChart(genreStats.slice(0, 15));
        renderRegionDistChart(regionDist.slice(0, 8));
    } catch (error) {
        console.error('加载首页失败:', error);
    }
}

function renderQualityDistChart(data) {
    const ctx = document.getElementById('qualityDistChart').getContext('2d');
    if (charts.qualityDist) charts.qualityDist.destroy();
    
    charts.qualityDist = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(data),
            datasets: [{
                data: Object.values(data),
                backgroundColor: [
                    '#ffd700',
                    '#c0c0c0',
                    '#cd7f32',
                    '#6c757d',
                    '#dc3545'
                ]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: { color: '#eaeaea' }
                }
            }
        }
    });
}

function renderGenreRatingChart(data) {
    const ctx = document.getElementById('genreRatingChart').getContext('2d');
    if (charts.genreRating) charts.genreRating.destroy();
    
    charts.genreRating = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.map(d => d.类型),
            datasets: [{
                label: '平均评分',
                data: data.map(d => d.平均评分),
                backgroundColor: 'rgba(233, 69, 96, 0.7)',
                borderColor: 'rgba(233, 69, 96, 1)',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            indexAxis: 'y',
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    min: 0,
                    max: 10,
                    ticks: { color: '#eaeaea' },
                    grid: { color: 'rgba(255,255,255,0.1)' }
                },
                y: {
                    ticks: { color: '#eaeaea' },
                    grid: { display: false }
                }
            }
        }
    });
}

function renderRegionDistChart(data) {
    const ctx = document.getElementById('regionDistChart').getContext('2d');
    if (charts.regionDist) charts.regionDist.destroy();
    
    charts.regionDist = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: data.map(d => d.地区),
            datasets: [{
                data: data.map(d => d.电影数量),
                backgroundColor: [
                    'rgba(233, 69, 96, 0.8)',
                    'rgba(78, 205, 196, 0.8)',
                    'rgba(102, 126, 234, 0.8)',
                    'rgba(240, 147, 251, 0.8)',
                    'rgba(255, 159, 67, 0.8)',
                    'rgba(46, 213, 115, 0.8)',
                    'rgba(255, 107, 107, 0.8)',
                    'rgba(72, 52, 212, 0.8)'
                ]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: { color: '#eaeaea' }
                }
            }
        }
    });
}

async function loadMovies() {
    const genre = document.getElementById('filter-genre').value;
    const country = document.getElementById('filter-country').value;
    const minRating = document.getElementById('filter-min-rating').value;
    const maxRating = document.getElementById('filter-max-rating').value;

    let url = `${API_BASE}/api/movies?page=${currentMoviePage}&per_page=${moviesPerPage}`;
    if (genre) url += `&genre=${encodeURIComponent(genre)}`;
    if (country) url += `&country=${encodeURIComponent(country)}`;
    if (minRating) url += `&min_rating=${minRating}`;
    if (maxRating) url += `&max_rating=${maxRating}`;

    try {
        const data = await fetch(url).then(r => r.json());
        
        document.getElementById('movies-total-count').textContent = `共 ${data.total} 条`;
        
        const tbody = document.getElementById('movies-table-body');
        tbody.innerHTML = data.movies.map((movie, idx) => `
            <tr>
                <td><strong>${movie.电影名称}</strong></td>
                <td><span class="rating-badge">${movie.评分}</span></td>
                <td>${movie.评价人数?.toLocaleString() || 'N/A'}</td>
                <td>${movie.类型 || 'N/A'}</td>
                <td>${movie['制片国家/地区'] || 'N/A'}</td>
                <td>${movie.上映年份 || 'N/A'}</td>
                <td>
                    <button class="btn btn-sm btn-primary" onclick="showMovieDetail(${(currentMoviePage - 1) * moviesPerPage + idx})">
                        <i class="bi bi-eye"></i>
                    </button>
                </td>
            </tr>
        `).join('');

        renderPagination(data.total_pages, currentMoviePage, 'movies-pagination', (page) => {
            currentMoviePage = page;
            loadMovies();
        });
    } catch (error) {
        console.error('加载电影列表失败:', error);
    }
}

function renderPagination(totalPages, currentPage, containerId, onPageChange) {
    const container = document.getElementById(containerId);
    if (!container || totalPages <= 1) {
        if (container) container.innerHTML = '';
        return;
    }

    let html = '<ul class="pagination">';
    
    html += `<li class="page-item ${currentPage === 1 ? 'disabled' : ''}">
        <a class="page-link" href="#" onclick="event.preventDefault(); ${currentPage > 1 ? `(${onPageChange})(${currentPage - 1})` : ''}">上一页</a>
    </li>`;

    const startPage = Math.max(1, currentPage - 2);
    const endPage = Math.min(totalPages, currentPage + 2);

    for (let i = startPage; i <= endPage; i++) {
        html += `<li class="page-item ${i === currentPage ? 'active' : ''}">
            <a class="page-link" href="#" onclick="event.preventDefault(); (${onPageChange})(${i})">${i}</a>
        </li>`;
    }

    html += `<li class="page-item ${currentPage === totalPages ? 'disabled' : ''}">
        <a class="page-link" href="#" onclick="event.preventDefault(); ${currentPage < totalPages ? `(${onPageChange})(${currentPage + 1})` : ''}">下一页</a>
    </li>`;

    html += '</ul>';
    container.innerHTML = html;
}

async function loadMovieSelectForSimilar() {
    try {
        const select = document.getElementById('similar-movie-select');
        const compareSelect = document.getElementById('compare-movie-select');
        
        if (select && select.options.length <= 1) {
            const movies = await fetch(`${API_BASE}/api/movies?per_page=1000`).then(r => r.json());
            if (movies && movies.movies) {
                movies.movies.forEach((movie, idx) => {
                    const option = document.createElement('option');
                    option.value = idx;
                    option.textContent = `${movie.电影名称} (${movie.评分})`;
                    if (select) select.appendChild(option);
                    
                    if (compareSelect) {
                        const compareOption = option.cloneNode(true);
                        compareSelect.appendChild(compareOption);
                    }
                });
            }
        }
    } catch (error) {
        console.error('加载电影选择器失败:', error);
    }
}

async function getSimilarMovies() {
    const movieIdx = document.getElementById('similar-movie-select').value;
    const count = document.getElementById('similar-count').value;
    
    if (!movieIdx) {
        alert('请选择一部电影');
        return;
    }

    try {
        const data = await fetch(`${API_BASE}/api/recommend/similar/${movieIdx}?top_n=${count}`).then(r => r.json());
        
        const container = document.getElementById('similar-results');
        container.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <i class="bi bi-lightbulb me-2"></i>相似电影推荐（基于内容相似度）
                </div>
                <div class="card-body">
                    <div class="row">
                        ${data.map((movie, idx) => `
                            <div class="col-md-6 mb-3">
                                <div class="movie-card">
                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                        <div class="movie-title">${idx + 1}. ${movie.电影名称}</div>
                                        <span class="rating-badge">${movie.评分}</span>
                                    </div>
                                    <div class="movie-info">类型: ${movie.类型 || 'N/A'}</div>
                                    <div class="movie-info">地区: ${movie['制片国家/地区'] || 'N/A'}</div>
                                    <div class="movie-info">评价人数: ${movie.评价人数?.toLocaleString() || 'N/A'}</div>
                                    <div class="mt-2">
                                        <div class="d-flex justify-content-between small mb-1">
                                            <span>相似度</span>
                                            <span>${(movie.相似度 * 100).toFixed(1)}%</span>
                                        </div>
                                        <div class="similarity-bar">
                                            <div class="similarity-fill" style="width: ${movie.相似度 * 100}%"></div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
    } catch (error) {
        console.error('获取相似电影失败:', error);
    }
}

async function getPreferenceRecommendations() {
    const countries = Array.from(document.getElementById('preference-countries').selectedOptions).map(o => o.value);
    const minRating = document.getElementById('preference-min-rating').value;
    const count = 10;

    let url = `${API_BASE}/api/recommend/preferences?min_rating=${minRating}&top_n=${count}`;
    selectedPreferenceGenres.forEach(g => url += `&genre=${encodeURIComponent(g)}`);
    countries.forEach(c => url += `&country=${encodeURIComponent(c)}`);

    try {
        const data = await fetch(url).then(r => r.json());
        
        const container = document.getElementById('preferences-results');
        container.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <i class="bi bi-lightbulb me-2"></i>基于偏好的推荐
                </div>
                <div class="card-body">
                    <div class="row">
                        ${data.map((movie, idx) => `
                            <div class="col-md-6 mb-3">
                                <div class="movie-card">
                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                        <div class="movie-title">${idx + 1}. ${movie.电影名称}</div>
                                        <span class="rating-badge">${movie.评分}</span>
                                    </div>
                                    <div class="movie-info">类型: ${movie.类型 || 'N/A'}</div>
                                    <div class="movie-info">地区: ${movie['制片国家/地区'] || 'N/A'}</div>
                                    <div class="movie-info">评价人数: ${movie.评价人数?.toLocaleString() || 'N/A'}</div>
                                    <div class="mt-2">
                                        <div class="d-flex justify-content-between small mb-1">
                                            <span>推荐分数</span>
                                            <span>${movie.推荐分数?.toFixed(2) || 'N/A'}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
    } catch (error) {
        console.error('获取偏好推荐失败:', error);
    }
}

async function getPopularRecommendations() {
    const genre = document.getElementById('popular-genre').value;
    const count = document.getElementById('popular-count').value;

    let url = `${API_BASE}/api/recommend/popular?top_n=${count}`;
    if (genre) url += `&genre=${encodeURIComponent(genre)}`;

    try {
        const data = await fetch(url).then(r => r.json());
        
        const container = document.getElementById('popular-results');
        container.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <i class="bi bi-fire me-2"></i>热门电影推荐${genre ? ` - ${genre}` : ''}
                </div>
                <div class="card-body">
                    <div class="row">
                        ${data.map((movie, idx) => `
                            <div class="col-md-6 mb-3">
                                <div class="movie-card">
                                    <div class="d-flex justify-content-between align-items-start mb-2">
                                        <div class="movie-title">${idx + 1}. ${movie.电影名称}</div>
                                        <span class="rating-badge">${movie.评分}</span>
                                    </div>
                                    <div class="movie-info">类型: ${movie.类型 || 'N/A'}</div>
                                    <div class="movie-info">地区: ${movie['制片国家/地区'] || 'N/A'}</div>
                                    <div class="movie-info">评价人数: ${movie.评价人数?.toLocaleString() || 'N/A'}</div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
    } catch (error) {
        console.error('获取热门推荐失败:', error);
    }
}

async function loadQualityMovies() {
    let url = `${API_BASE}/api/quality/all`;
    selectedQualityGenres.forEach(g => url += `&genre=${encodeURIComponent(g)}`);
    const minRating = document.getElementById('quality-min-rating').value;
    const maxRating = document.getElementById('quality-max-rating').value;
    const sortBy = document.getElementById('quality-sort').value;
    
    if (minRating) url += `&min_rating=${minRating}`;
    if (maxRating) url += `&max_rating=${maxRating}`;

    try {
        let data = await fetch(url).then(r => r.json());
        
        data.sort((a, b) => {
            if (sortBy === '综合评分') return b.综合评分 - a.综合评分;
            if (sortBy === '评分') return b.评分 - a.评分;
            if (sortBy === '评价人数') return b.评价人数 - a.评价人数;
            return 0;
        });

        const tbody = document.getElementById('quality-table-body');
        tbody.innerHTML = data.map((movie, idx) => `
            <tr>
                <td>${idx + 1}</td>
                <td><strong>${movie.电影名称}</strong></td>
                <td>${movie.评分}</td>
                <td><strong>${movie.综合评分.toFixed(2)}</strong></td>
                <td><span class="badge quality-${movie.质量等级}">${movie.质量等级}</span></td>
                <td>${movie.评价人数?.toLocaleString() || 'N/A'}</td>
                <td>${movie.类型 || 'N/A'}</td>
                <td>
                    <input type="checkbox" class="compare-checkbox" data-movie="${movie.电影名称}">
                </td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('加载质量评价失败:', error);
    }
}

async function loadQualityAnalysis() {
    try {
        const [qualityDist, genreStats] = await Promise.all([
            fetch(`${API_BASE}/api/quality/distribution`).then(r => r.json()),
            fetch(`${API_BASE}/api/quality/genre-stats`).then(r => r.json())
        ]);

        renderQualityPieChart(qualityDist);

        const genreTable = document.getElementById('genre-quality-table');
        genreTable.innerHTML = Object.entries(genreStats).map(([genre, stats]) => `
            <tr>
                <td><strong>${genre}</strong></td>
                <td>${stats.电影数量}</td>
                <td>${stats.平均评分}</td>
                <td>${stats.平均综合评分}</td>
                <td>${stats.质量等级分布?.S || 0}</td>
                <td>${stats.质量等级分布?.A || 0}</td>
                <td>${stats.质量等级分布?.B || 0}</td>
                <td>${stats.质量等级分布?.C || 0}</td>
                <td>${stats.质量等级分布?.D || 0}</td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('加载质量分析失败:', error);
    }
}

function renderQualityPieChart(data) {
    const ctx = document.getElementById('qualityPieChart').getContext('2d');
    if (charts.qualityPie) charts.qualityPie.destroy();
    
    charts.qualityPie = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(data),
            datasets: [{
                data: Object.values(data),
                backgroundColor: [
                    '#ffd700',
                    '#c0c0c0',
                    '#cd7f32',
                    '#6c757d',
                    '#dc3545'
                ]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: { color: '#eaeaea' }
                }
            }
        }
    });
}

async function compareMovies() {
    const select = document.getElementById('compare-movie-select');
    const selectedIndices = Array.from(select.selectedOptions).map(o => parseInt(o.value));
    
    if (selectedIndices.length < 2) {
        alert('请至少选择2部电影进行对比');
        return;
    }

    let url = `${API_BASE}/api/quality/compare?`;
    selectedIndices.forEach(i => url += `idx=${i}&`);

    try {
        const data = await fetch(url).then(r => r.json());
        
        const container = document.getElementById('compare-results');
        container.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <i class="bi bi-bar-chart me-2"></i>电影质量对比
                </div>
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table">
                            <thead>
                                <tr>
                                    <th>指标</th>
                                    ${data.map(m => `<th>${m.电影名称}</th>`).join('')}
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>原始评分</td>
                                    ${data.map(m => `<td><span class="rating-badge">${m.原始评分}</span></td>`).join('')}
                                </tr>
                                <tr>
                                    <td>综合评分</td>
                                    ${data.map(m => `<td><strong>${m.综合评分}</strong></td>`).join('')}
                                </tr>
                                <tr>
                                    <td>质量等级</td>
                                    ${data.map(m => `<td><span class="badge quality-${m.质量等级}">${m.质量等级}</span></td>`).join('')}
                                </tr>
                                <tr>
                                    <td>评价人数</td>
                                    ${data.map(m => `<td>${m.评价人数?.toLocaleString() || 'N/A'}</td>`).join('')}
                                </tr>
                                <tr>
                                    <td>短评数量</td>
                                    ${data.map(m => `<td>${m.短评数量?.toLocaleString() || 'N/A'}</td>`).join('')}
                                </tr>
                                <tr>
                                    <td>影评数量</td>
                                    ${data.map(m => `<td>${m.影评数量?.toLocaleString() || 'N/A'}</td>`).join('')}
                                </tr>
                                <tr>
                                    <td>评分偏差</td>
                                    ${data.map(m => `<td>${m.评分偏差 > 0 ? '+' : ''}${m.评分偏差}</td>`).join('')}
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <div class="chart-container mt-4" style="height: 300px;">
                        <canvas id="compareChart"></canvas>
                    </div>
                </div>
            </div>
        `;

        setTimeout(() => {
            const ctx = document.getElementById('compareChart').getContext('2d');
            if (charts.compare) charts.compare.destroy();
            
            charts.compare = new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: ['原始评分', '综合评分', '热度指数'],
                    datasets: data.map((m, idx) => ({
                        label: m.电影名称,
                        data: [m.原始评分, m.综合评分, m.热度指数 * 10],
                        backgroundColor: `rgba(233, 69, 96, ${0.7 - idx * 0.15})`
                    }))
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { labels: { color: '#eaeaea' } }
                    },
                    scales: {
                        y: {
                            min: 0,
                            max: 10,
                            ticks: { color: '#eaeaea' },
                            grid: { color: 'rgba(255,255,255,0.1)' }
                        },
                        x: {
                            ticks: { color: '#eaeaea' },
                            grid: { color: 'rgba(255,255,255,0.1)' }
                        }
                    }
                }
            });
        }, 100);
    } catch (error) {
        console.error('对比电影失败:', error);
    }
}

async function loadYearTrends() {
    const startYear = document.getElementById('trend-start-year').value;
    const endYear = document.getElementById('trend-end-year').value;

    try {
        const data = await fetch(`${API_BASE}/api/trend/by-year?start_year=${startYear}&end_year=${endYear}`).then(r => r.json());
        
        renderMovieCountChart(data);
        renderAvgRatingChart(data);
    } catch (error) {
        console.error('加载年度趋势失败:', error);
    }
}

function renderMovieCountChart(data) {
    const ctx = document.getElementById('movieCountChart').getContext('2d');
    if (charts.movieCount) charts.movieCount.destroy();
    
    charts.movieCount = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.map(d => d.年份),
            datasets: [{
                label: '电影数量',
                data: data.map(d => d.电影数量),
                backgroundColor: 'rgba(233, 69, 96, 0.7)',
                borderColor: 'rgba(233, 69, 96, 1)',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: '#eaeaea' } }
            },
            scales: {
                y: {
                    ticks: { color: '#eaeaea' },
                    grid: { color: 'rgba(255,255,255,0.1)' }
                },
                x: {
                    ticks: { color: '#eaeaea' },
                    grid: { color: 'rgba(255,255,255,0.1)' }
                }
            }
        }
    });
}

function renderAvgRatingChart(data) {
    const ctx = document.getElementById('avgRatingChart').getContext('2d');
    if (charts.avgRating) charts.avgRating.destroy();
    
    charts.avgRating = new Chart(ctx, {
        type: 'line',
        data: {
            labels: data.map(d => d.年份),
            datasets: [{
                label: '平均评分',
                data: data.map(d => d.平均评分),
                borderColor: 'rgba(78, 205, 196, 1)',
                backgroundColor: 'rgba(78, 205, 196, 0.2)',
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: '#eaeaea' } }
            },
            scales: {
                y: {
                    min: 0,
                    max: 10,
                    ticks: { color: '#eaeaea' },
                    grid: { color: 'rgba(255,255,255,0.1)' }
                },
                x: {
                    ticks: { color: '#eaeaea' },
                    grid: { color: 'rgba(255,255,255,0.1)' }
                }
            }
        }
    });
}

async function loadGenreTrends() {
    const startYear = document.getElementById('genre-trend-start-year').value;
    const endYear = document.getElementById('genre-trend-end-year').value;

    try {
        const data = await fetch(`${API_BASE}/api/trend/genre-trends?start_year=${startYear}&end_year=${endYear}&top_n=8`).then(r => r.json());
        
        renderGenreTrendChart(data);
        loadGenreRatingTrends();
    } catch (error) {
        console.error('加载类型趋势失败:', error);
    }
}

async function loadGenreGrowth() {
    try {
        const data = await fetch(`${API_BASE}/api/trend/genre-growth`).then(r => r.json());
        
        const ctx = document.getElementById('genreGrowthChart').getContext('2d');
        if (charts.genreGrowth) charts.genreGrowth.destroy();
        
        const sorted = data.sort((a, b) => b.增长率 - a.增长率).slice(0, 15);
        
        charts.genreGrowth = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: sorted.map(d => d.类型),
                datasets: [{
                    label: '增长率 (%)',
                    data: sorted.map(d => d.增长率),
                    backgroundColor: sorted.map(d => d.增长率 > 0 ? 'rgba(46, 213, 115, 0.7)' : 'rgba(255, 107, 107, 0.7)'),
                    borderColor: sorted.map(d => d.增长率 > 0 ? 'rgba(46, 213, 115, 1)' : 'rgba(255, 107, 107, 1)'),
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                indexAxis: 'y',
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: {
                        ticks: { color: '#eaeaea' },
                        grid: { color: 'rgba(255,255,255,0.1)' }
                    },
                    y: {
                        ticks: { color: '#eaeaea' },
                        grid: { display: false }
                    }
                }
            }
        });
    } catch (error) {
        console.error('加载类型增长失败:', error);
    }
}

async function loadGenreRatingTrends() {
    try {
        const data = await fetch(`${API_BASE}/api/trend/rating-by-genre`).then(r => r.json());
        
        const ctx = document.getElementById('genreRatingTrendChart').getContext('2d');
        if (charts.genreRatingTrend) charts.genreRatingTrend.destroy();
        
        const datasets = Object.entries(data).slice(0, 6).map(([genre, trendData], idx) => {
            const colors = [
                'rgba(233, 69, 96, 1)',
                'rgba(78, 205, 196, 1)',
                'rgba(102, 126, 234, 1)',
                'rgba(240, 147, 251, 1)',
                'rgba(255, 159, 67, 1)',
                'rgba(46, 213, 115, 1)'
            ];
            return {
                label: genre,
                data: trendData.map(d => ({ x: d.年份, y: d.平均评分 })),
                borderColor: colors[idx % colors.length],
                backgroundColor: colors[idx % colors.length].replace('1)', '0.2)'),
                fill: false,
                tension: 0.4,
                showLine: true
            };
        });

        charts.genreRatingTrend = new Chart(ctx, {
            type: 'scatter',
            data: { datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { labels: { color: '#eaeaea' } }
                },
                scales: {
                    y: {
                        min: 0,
                        max: 10,
                        ticks: { color: '#eaeaea' },
                        grid: { color: 'rgba(255,255,255,0.1)' },
                        title: {
                            display: true,
                            text: '平均评分',
                            color: '#eaeaea'
                        }
                    },
                    x: {
                        type: 'linear',
                        ticks: { color: '#eaeaea' },
                        grid: { color: 'rgba(255,255,255,0.1)' },
                        title: {
                            display: true,
                            text: '年份',
                            color: '#eaeaea'
                        }
                    }
                }
            }
        });
    } catch (error) {
        console.error('加载类型评分趋势失败:', error);
    }
}

function renderGenreTrendChart(data) {
    const ctx = document.getElementById('genreTrendChart').getContext('2d');
    if (charts.genreTrend) charts.genreTrend.destroy();
    
    const years = Object.keys(data.trends_by_year).map(y => parseInt(y)).sort((a, b) => a - b);
    const genres = data.top_genres;
    
    const datasets = genres.map((genre, idx) => {
        const colors = [
            'rgba(233, 69, 96, 0.7)',
            'rgba(78, 205, 196, 0.7)',
            'rgba(102, 126, 234, 0.7)',
            'rgba(240, 147, 251, 0.7)',
            'rgba(255, 159, 67, 0.7)',
            'rgba(46, 213, 115, 0.7)',
            'rgba(255, 107, 107, 0.7)',
            'rgba(72, 52, 212, 0.7)'
        ];
        return {
            label: genre,
            data: years.map(year => data.trends_by_year[year]?.[genre]?.数量 || 0),
            backgroundColor: colors[idx % colors.length],
            stack: 'Stack 0'
        };
    });

    charts.genreTrend = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: years,
            datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { 
                    position: 'top',
                    labels: { color: '#eaeaea' }
                }
            },
            scales: {
                y: {
                    stacked: true,
                    ticks: { color: '#eaeaea' },
                    grid: { color: 'rgba(255,255,255,0.1)' }
                },
                x: {
                    stacked: true,
                    ticks: { color: '#eaeaea' },
                    grid: { color: 'rgba(255,255,255,0.1)' }
                }
            }
        }
    });
}

async function loadIndustryAnalysis() {
    try {
        const [genreStats, topActors] = await Promise.all([
            fetch(`${API_BASE}/api/trend/genre-rating-correlation`).then(r => r.json()),
            fetch(`${API_BASE}/api/trend/industry`).then(r => r.json())
        ]);

        const sortedGenres = genreStats.sort((a, b) => b.平均评分 - a.平均评分).slice(0, 15);
        
        const ctx = document.getElementById('industryGenreRatingChart').getContext('2d');
        if (charts.industryGenreRating) charts.industryGenreRating.destroy();
        
        charts.industryGenreRating = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: sortedGenres.map(d => d.类型),
                datasets: [{
                    label: '平均评分',
                    data: sortedGenres.map(d => d.平均评分),
                    backgroundColor: 'rgba(102, 126, 234, 0.7)',
                    borderColor: 'rgba(102, 126, 234, 1)',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                indexAxis: 'y',
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    x: {
                        min: 0,
                        max: 10,
                        ticks: { color: '#eaeaea' },
                        grid: { color: 'rgba(255,255,255,0.1)' }
                    },
                    y: {
                        ticks: { color: '#eaeaea' },
                        grid: { display: false }
                    }
                }
            }
        });

        const actorsContainer = document.getElementById('top-actors-container');
        actorsContainer.innerHTML = topActors.top_actors.map((actor, idx) => `
            <div class="col-md-3 mb-3">
                <div class="movie-card">
                    <div class="movie-title">${idx + 1}. ${actor.演员}</div>
                    <div class="movie-info">参演电影: ${actor.电影数量} 部</div>
                </div>
            </div>
        `).join('');
    } catch (error) {
        console.error('加载产业分析失败:', error);
    }
}

async function loadCultureAnalysis() {
    try {
        const [regionDist, ratingCompare, styleAnalysis] = await Promise.all([
            fetch(`${API_BASE}/api/culture/regional-distribution`).then(r => r.json()),
            fetch(`${API_BASE}/api/culture/rating-comparison`).then(r => r.json()),
            fetch(`${API_BASE}/api/culture/style-analysis`).then(r => r.json())
        ]);

        renderRegionPieChart(regionDist.slice(0, 8));
        renderRegionRatingChart(ratingCompare.slice(0, 10));

        const ratingTable = document.getElementById('region-rating-table');
        ratingTable.innerHTML = ratingCompare.map(region => `
            <tr>
                <td><strong>${region.地区}</strong></td>
                <td>${region.电影数量}</td>
                <td><span class="rating-badge">${region.平均评分}</span></td>
                <td>${region.评分中位数}</td>
                <td>${region.评分最高}</td>
                <td>${region.评分最低}</td>
                <td>${region.平均评价人数?.toLocaleString() || 'N/A'}</td>
            </tr>
        `).join('');

        const compareSelect = document.getElementById('culture-compare-regions');
        compareSelect.innerHTML = '';
        ratingCompare.forEach(region => {
            const option = document.createElement('option');
            option.value = region.地区;
            option.textContent = region.地区;
            compareSelect.appendChild(option);
        });

        renderRegionGenreChart(styleAnalysis);
        renderRegionActors(styleAnalysis);
    } catch (error) {
        console.error('加载跨文化分析失败:', error);
    }
}

function renderRegionPieChart(data) {
    const ctx = document.getElementById('regionPieChart').getContext('2d');
    if (charts.regionPie) charts.regionPie.destroy();
    
    charts.regionPie = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: data.map(d => d.地区),
            datasets: [{
                data: data.map(d => d.电影数量),
                backgroundColor: [
                    'rgba(233, 69, 96, 0.8)',
                    'rgba(78, 205, 196, 0.8)',
                    'rgba(102, 126, 234, 0.8)',
                    'rgba(240, 147, 251, 0.8)',
                    'rgba(255, 159, 67, 0.8)',
                    'rgba(46, 213, 115, 0.8)',
                    'rgba(255, 107, 107, 0.8)',
                    'rgba(72, 52, 212, 0.8)'
                ]
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: { color: '#eaeaea' }
                }
            }
        }
    });
}

function renderRegionRatingChart(data) {
    const ctx = document.getElementById('regionRatingChart').getContext('2d');
    if (charts.regionRating2) charts.regionRating2.destroy();
    
    charts.regionRating2 = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.map(d => d.地区),
            datasets: [{
                label: '平均评分',
                data: data.map(d => d.平均评分),
                backgroundColor: 'rgba(78, 205, 196, 0.7)',
                borderColor: 'rgba(78, 205, 196, 1)',
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    min: 0,
                    max: 10,
                    ticks: { color: '#eaeaea' },
                    grid: { color: 'rgba(255,255,255,0.1)' }
                },
                x: {
                    ticks: { color: '#eaeaea' },
                    grid: { color: 'rgba(255,255,255,0.1)' }
                }
            }
        }
    });
}

function renderRegionGenreChart(styleAnalysis) {
    const ctx = document.getElementById('regionGenreChart').getContext('2d');
    if (charts.regionGenre) charts.regionGenre.destroy();
    
    const regions = ['中国', '美国', '日本', '韩国', '欧洲其他', '印度'];
    const allGenres = new Set();
    
    regions.forEach(region => {
        if (styleAnalysis.地区类型偏好[region]) {
            Object.keys(styleAnalysis.地区类型偏好[region]).forEach(g => allGenres.add(g));
        }
    });

    const datasets = regions.map((region, idx) => {
        const colors = [
            'rgba(233, 69, 96, 0.7)',
            'rgba(78, 205, 196, 0.7)',
            'rgba(102, 126, 234, 0.7)',
            'rgba(240, 147, 251, 0.7)',
            'rgba(255, 159, 67, 0.7)',
            'rgba(46, 213, 115, 0.7)'
        ];
        return {
            label: region,
            data: Array.from(allGenres).map(genre => 
                styleAnalysis.地区类型偏好[region]?.[genre]?.比例 || 0
            ),
            backgroundColor: colors[idx % colors.length]
        };
    });

    charts.regionGenre = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: Array.from(allGenres),
            datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { 
                    position: 'top',
                    labels: { color: '#eaeaea' }
                }
            },
            scales: {
                y: {
                    ticks: { color: '#eaeaea' },
                    grid: { color: 'rgba(255,255,255,0.1)' },
                    title: {
                        display: true,
                        text: '占比 (%)',
                        color: '#eaeaea'
                    }
                },
                x: {
                    ticks: { color: '#eaeaea' },
                    grid: { color: 'rgba(255,255,255,0.1)' }
                }
            }
        }
    });
}

function renderRegionActors(styleAnalysis) {
    const container = document.getElementById('region-actors-container');
    const regions = ['中国', '美国', '日本', '韩国', '欧洲其他', '印度'];
    
    let html = '';
    regions.forEach(region => {
        const actors = styleAnalysis.热门演员地区分布[region];
        if (actors && actors.length > 0) {
            html += `
                <div class="mb-4">
                    <h6 class="text-primary mb-2"><i class="bi bi-geo-alt me-1"></i>${region}</h6>
                    ${actors.slice(0, 5).map((actor, idx) => `
                        <div class="d-flex justify-content-between align-items-center py-1 border-bottom border-secondary">
                            <span>${idx + 1}. ${actor.演员}</span>
                            <span class="text-muted">${actor.电影数量} 部</span>
                        </div>
                    `).join('')}
                </div>
            `;
        }
    });
    
    container.innerHTML = html;
}

async function compareRegions() {
    const select = document.getElementById('culture-compare-regions');
    const selectedRegions = Array.from(select.selectedOptions).map(o => o.value);
    
    if (selectedRegions.length < 2) {
        alert('请至少选择2个地区进行对比');
        return;
    }

    let url = `${API_BASE}/api/culture/compare-regions?`;
    selectedRegions.forEach(r => url += `region=${encodeURIComponent(r)}&`);

    try {
        const data = await fetch(url).then(r => r.json());
        
        const container = document.getElementById('culture-compare-results');
        container.innerHTML = `
            <div class="card">
                <div class="card-header">
                    <i class="bi bi-bar-chart me-2"></i>地区电影对比
                </div>
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table">
                            <thead>
                                <tr>
                                    <th>指标</th>
                                    ${data.map(d => `<th>${d.地区}</th>`).join('')}
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>电影数量</td>
                                    ${data.map(d => `<td><strong>${d.电影数量}</strong></td>`).join('')}
                                </tr>
                                <tr>
                                    <td>平均评分</td>
                                    ${data.map(d => `<td><span class="rating-badge">${d.平均评分}</span></td>`).join('')}
                                </tr>
                                <tr>
                                    <td>热门类型</td>
                                    ${data.map(d => `<td>${d.热门类型?.join(', ') || 'N/A'}</td>`).join('')}
                                </tr>
                                <tr>
                                    <td>类型多样性</td>
                                    ${data.map(d => `<td>${d.类型多样性 || 'N/A'}</td>`).join('')}
                                </tr>
                                <tr>
                                    <td>平均评价人数</td>
                                    ${data.map(d => `<td>${d.平均评价人数?.toLocaleString() || 'N/A'}</td>`).join('')}
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <div class="row mt-4">
                        <div class="col-md-6">
                            <div class="chart-container" style="height: 300px;">
                                <canvas id="regionCompareChart1"></canvas>
                            </div>
                        </div>
                        <div class="col-md-6">
                            <div class="chart-container" style="height: 300px;">
                                <canvas id="regionCompareChart2"></canvas>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        setTimeout(() => {
            const ctx1 = document.getElementById('regionCompareChart1').getContext('2d');
            if (charts.regionCompare1) charts.regionCompare1.destroy();
            
            charts.regionCompare1 = new Chart(ctx1, {
                type: 'bar',
                data: {
                    labels: data.map(d => d.地区),
                    datasets: [{
                        label: '电影数量',
                        data: data.map(d => d.电影数量),
                        backgroundColor: 'rgba(233, 69, 96, 0.7)'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { labels: { color: '#eaeaea' } },
                        title: {
                            display: true,
                            text: '各地区电影数量',
                            color: '#eaeaea'
                        }
                    },
                    scales: {
                        y: {
                            ticks: { color: '#eaeaea' },
                            grid: { color: 'rgba(255,255,255,0.1)' }
                        },
                        x: {
                            ticks: { color: '#eaeaea' },
                            grid: { color: 'rgba(255,255,255,0.1)' }
                        }
                    }
                }
            });

            const ctx2 = document.getElementById('regionCompareChart2').getContext('2d');
            if (charts.regionCompare2) charts.regionCompare2.destroy();
            
            charts.regionCompare2 = new Chart(ctx2, {
                type: 'bar',
                data: {
                    labels: data.map(d => d.地区),
                    datasets: [{
                        label: '平均评分',
                        data: data.map(d => d.平均评分),
                        backgroundColor: 'rgba(78, 205, 196, 0.7)'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { labels: { color: '#eaeaea' } },
                        title: {
                            display: true,
                            text: '各地区平均评分',
                            color: '#eaeaea'
                        }
                    },
                    scales: {
                        y: {
                            min: 0,
                            max: 10,
                            ticks: { color: '#eaeaea' },
                            grid: { color: 'rgba(255,255,255,0.1)' }
                        },
                        x: {
                            ticks: { color: '#eaeaea' },
                            grid: { color: 'rgba(255,255,255,0.1)' }
                        }
                    }
                }
            });
        }, 100);
    } catch (error) {
        console.error('对比地区失败:', error);
    }
}

async function showMovieDetail(idx) {
    currentMovieIndex = idx;
    
    try {
        const [movie, quality] = await Promise.all([
            fetch(`${API_BASE}/api/movie/${idx}`).then(r => r.json()),
            fetch(`${API_BASE}/api/quality/${idx}`).then(r => r.json())
        ]);

        document.getElementById('modal-movie-title').textContent = movie.电影名称;
        
        const body = document.getElementById('modal-movie-body');
        body.innerHTML = `
            <div class="row">
                <div class="col-md-6">
                    <h6 class="text-primary mb-2"><i class="bi bi-info-circle me-1"></i>基本信息</h6>
                    <p><strong>评分:</strong> <span class="rating-badge">${movie.评分}</span></p>
                    <p><strong>评价人数:</strong> ${movie.评价人数?.toLocaleString() || 'N/A'}</p>
                    <p><strong>类型:</strong> ${movie.类型 || 'N/A'}</p>
                    <p><strong>导演:</strong> ${movie.导演 || 'N/A'}</p>
                    <p><strong>编剧:</strong> ${movie.编剧 || 'N/A'}</p>
                    <p><strong>主演:</strong> ${movie.主演 || 'N/A'}</p>
                    <p><strong>制片国家/地区:</strong> ${movie['制片国家/地区'] || 'N/A'}</p>
                    <p><strong>语言:</strong> ${movie.语言 || 'N/A'}</p>
                    <p><strong>上映日期:</strong> ${movie.上映日期 || 'N/A'}</p>
                    <p><strong>片长:</strong> ${movie.片长 || 'N/A'} 分钟</p>
                </div>
                <div class="col-md-6">
                    <h6 class="text-primary mb-2"><i class="bi bi-star me-1"></i>质量评价</h6>
                    ${quality ? `
                        <p><strong>综合评分:</strong> <span class="badge quality-${quality.质量等级}" style="font-size: 1.2rem;">${quality.综合评分}</span></p>
                        <p><strong>质量等级:</strong> <span class="badge quality-${quality.质量等级}">${quality.质量等级}</span></p>
                        <p><strong>评分偏差:</strong> ${quality.评分偏差 > 0 ? '+' : ''}${quality.评分偏差}</p>
                        <p><strong>短评数量:</strong> ${quality.短评数量?.toLocaleString() || 'N/A'}</p>
                        <p><strong>影评数量:</strong> ${quality.影评数量?.toLocaleString() || 'N/A'}</p>
                        <p><strong>热度指数:</strong> ${quality.热度指数?.toFixed(4) || 'N/A'}</p>
                    ` : '<p class="text-muted">暂无质量评价数据</p>'}
                    
                    <h6 class="text-primary mb-2 mt-4"><i class="bi bi-graph-up me-1"></i>评分分布</h6>
                    ${movie['5星人数'] ? `
                        <div class="mb-2">
                            <div class="d-flex justify-content-between small">
                                <span>5星</span>
                                <span>${movie['5星人数']}</span>
                            </div>
                            <div class="progress" style="height: 8px;">
                                <div class="progress-bar bg-success" style="width: ${parseFloat(movie['5星人数']) || 0}%"></div>
                            </div>
                        </div>
                        <div class="mb-2">
                            <div class="d-flex justify-content-between small">
                                <span>4星</span>
                                <span>${movie['4星人数']}</span>
                            </div>
                            <div class="progress" style="height: 8px;">
                                <div class="progress-bar bg-info" style="width: ${parseFloat(movie['4星人数']) || 0}%"></div>
                            </div>
                        </div>
                        <div class="mb-2">
                            <div class="d-flex justify-content-between small">
                                <span>3星</span>
                                <span>${movie['3星人数']}</span>
                            </div>
                            <div class="progress" style="height: 8px;">
                                <div class="progress-bar bg-warning" style="width: ${parseFloat(movie['3星人数']) || 0}%"></div>
                            </div>
                        </div>
                        <div class="mb-2">
                            <div class="d-flex justify-content-between small">
                                <span>2星</span>
                                <span>${movie['2星人数']}</span>
                            </div>
                            <div class="progress" style="height: 8px;">
                                <div class="progress-bar bg-danger" style="width: ${parseFloat(movie['2星人数']) || 0}%"></div>
                            </div>
                        </div>
                        <div class="mb-2">
                            <div class="d-flex justify-content-between small">
                                <span>1星</span>
                                <span>${movie['1星人数']}</span>
                            </div>
                            <div class="progress" style="height: 8px;">
                                <div class="progress-bar bg-secondary" style="width: ${parseFloat(movie['1星人数']) || 0}%"></div>
                            </div>
                        </div>
                    ` : '<p class="text-muted">暂无评分分布数据</p>'}
                </div>
            </div>
            ${movie.剧情简介 ? `
                <div class="mt-4">
                    <h6 class="text-primary mb-2"><i class="bi bi-file-text me-1"></i>剧情简介</h6>
                    <p class="text-muted">${movie.剧情简介}</p>
                </div>
            ` : ''}
        `;

        new bootstrap.Modal(document.getElementById('movieDetailModal')).show();
    } catch (error) {
        console.error('获取电影详情失败:', error);
    }
}
