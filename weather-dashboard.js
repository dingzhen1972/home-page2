// 天气仪表板 JavaScript
// Weather API Key - 使用免费的 Open-Meteo API（无需密钥）

const WEATHER_API_URL = 'https://api.open-meteo.com/v1/forecast';
const GEOCODING_API_URL = 'https://geocoding-api.open-meteo.com/v1/search';

let currentUnit = 'celsius';
let currentLatitude = 39.9042; // 北京默认坐标
let currentLongitude = 116.4074;

// DOM 元素
const cityInput = document.getElementById('cityInput');
const searchBtn = document.getElementById('searchBtn');
const locationBtn = document.getElementById('locationBtn');
const cityName = document.getElementById('cityName');
const currentTemp = document.getElementById('currentTemp');
const weatherDescription = document.getElementById('weatherDescription');
const weatherIcon = document.getElementById('weatherIcon');
const feelsLike = document.getElementById('feelsLike');
const humidity = document.getElementById('humidity');
const windSpeed = document.getElementById('windSpeed');
const pressure = document.getElementById('pressure');
const visibility = document.getElementById('visibility');
const uvIndex = document.getElementById('uvIndex');
const lastUpdate = document.getElementById('lastUpdate');
const celsiusBtn = document.getElementById('celsiusBtn');
const fahrenheitBtn = document.getElementById('fahrenheitBtn');
const forecastContainer = document.getElementById('forecastContainer');
const hourlyContainer = document.getElementById('hourlyContainer');
const loadingSpinner = document.getElementById('loadingSpinner');
const errorNotification = document.getElementById('errorNotification');
const alertsContainer = document.getElementById('alertsContainer');
const alertsList = document.getElementById('alertsList');
const favoriteBtns = document.querySelectorAll('.favorite-btn');

// 初始化
window.addEventListener('load', () => {
    fetchWeatherByCoordinates(currentLatitude, currentLongitude);
});

// 事件监听
searchBtn.addEventListener('click', handleSearch);
cityInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleSearch();
});
locationBtn.addEventListener('click', handleGeolocation);
celsiusBtn.addEventListener('click', () => setUnit('celsius'));
fahrenheitBtn.addEventListener('click', () => setUnit('fahrenheit'));
favoriteBtns.forEach(btn => {
    btn.addEventListener('click', () => handleFavoriteCity(btn.dataset.city));
});

// 处理搜索
async function handleSearch() {
    const city = cityInput.value.trim();
    if (!city) {
        showError('请输入城市名称 / Please enter a city name');
        return;
    }
    
    try {
        showLoading(true);
        const coordinates = await searchCity(city);
        if (coordinates) {
            currentLatitude = coordinates.latitude;
            currentLongitude = coordinates.longitude;
            await fetchWeatherByCoordinates(coordinates.latitude, coordinates.longitude);
        }
    } catch (error) {
        showError('搜索失败，请重试 / Search failed, please try again');
    } finally {
        showLoading(false);
    }
}

// 搜索城市
async function searchCity(cityName) {
    try {
        const response = await fetch(`${GEOCODING_API_URL}?name=${encodeURIComponent(cityName)}&count=1&language=zh&format=json`);
        const data = await response.json();
        
        if (data.results && data.results.length > 0) {
            const result = data.results[0];
            return {
                latitude: result.latitude,
                longitude: result.longitude,
                name: result.name,
                country: result.country
            };
        } else {
            showError('未找到城市 / City not found');
            return null;
        }
    } catch (error) {
        console.error('搜索错误:', error);
        showError('搜索请求失败 / Search request failed');
        return null;
    }
}

// 处理地理定位
function handleGeolocation() {
    if (!navigator.geolocation) {
        showError('你的浏览器不支持地理定位 / Geolocation not supported');
        return;
    }
    
    showLoading(true);
    navigator.geolocation.getCurrentPosition(
        (position) => {
            currentLatitude = position.coords.latitude;
            currentLongitude = position.coords.longitude;
            fetchWeatherByCoordinates(currentLatitude, currentLongitude);
            showLoading(false);
        },
        (error) => {
            showLoading(false);
            showError('无法获取位置 / Unable to get location: ' + error.message);
        }
    );
}

// 获取天气数据
async function fetchWeatherByCoordinates(latitude, longitude) {
    try {
        showLoading(true);
        const response = await fetch(
            `${WEATHER_API_URL}?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code,relative_humidity_2m,apparent_temperature_2m,wind_speed_10m,pressure_msl,visibility,uv_index&hourly=temperature_2m,weather_code,relative_humidity_2m,precipitation_probability,wind_speed_10m,visibility&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,weather_code&temperature_unit=${currentUnit === 'fahrenheit' ? 'fahrenheit' : 'celsius'}&wind_speed_unit=ms&timezone=auto`
        );
        
        if (!response.ok) throw new Error('天气数据获取失败');
        
        const data = await response.json();
        
        // 获取城市名称
        const geoData = await searchCity(latitude + ',' + longitude);
        const displayCityName = geoData ? `${geoData.name}, ${geoData.country}` : '未知城市';
        
        updateCurrentWeather(data.current, displayCityName);
        updateHourlyForecast(data.hourly);
        updateDailyForecast(data.daily);
        
    } catch (error) {
        console.error('天气获取错误:', error);
        showError('天气数据获取失败 / Failed to fetch weather data');
    } finally {
        showLoading(false);
    }
}

// 更新当前天气
function updateCurrentWeather(current, displayCityName) {
    cityName.textContent = displayCityName;
    currentTemp.textContent = Math.round(current.temperature_2m);
    feelsLike.textContent = Math.round(current.apparent_temperature_2m) + (currentUnit === 'celsius' ? '°C' : '°F');
    humidity.textContent = current.relative_humidity_2m + '%';
    windSpeed.textContent = current.wind_speed_10m.toFixed(1) + ' m/s';
    pressure.textContent = current.pressure_msl + ' hPa';
    visibility.textContent = (current.visibility / 1000).toFixed(1) + ' km';
    uvIndex.textContent = current.uv_index.toFixed(1);
    
    // 更新描述和图标
    const { description, icon } = getWeatherDescription(current.weather_code);
    weatherDescription.textContent = description;
    weatherIcon.src = icon;
    weatherIcon.alt = description;
    
    // 更新时间
    lastUpdate.textContent = '更新于 ' + new Date().toLocaleTimeString('zh-CN');
}

// 更新小时预报
function updateHourlyForecast(hourly) {
    hourlyContainer.innerHTML = '';
    const currentHour = new Date().getHours();
    
    for (let i = 0; i < 24; i++) {
        const index = i;
        const hour = (currentHour + i) % 24;
        const time = String(hour).padStart(2, '0') + ':00';
        const temp = Math.round(hourly.temperature_2m[index]);
        const weatherCode = hourly.weather_code[index];
        const humidity = hourly.relative_humidity_2m[index];
        const rainProb = hourly.precipitation_probability[index];
        
        const { description, icon } = getWeatherDescription(weatherCode);
        
        const card = document.createElement('div');
        card.className = 'hourly-card';
        card.innerHTML = `
            <div class="hourly-time">${time}</div>
            <img src="${icon}" alt="${description}" class="hourly-icon">
            <div class="hourly-temp">${temp}°</div>
            <div class="hourly-desc">${description}</div>
            <div class="hourly-desc">💧 ${rainProb}%</div>
        `;
        hourlyContainer.appendChild(card);
    }
}

// 更新日预报
function updateDailyForecast(daily) {
    forecastContainer.innerHTML = '';
    const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    
    for (let i = 0; i < Math.min(5, daily.time.length); i++) {
        const date = new Date(daily.time[i]);
        const dayName = days[date.getDay()];
        const maxTemp = Math.round(daily.temperature_2m_max[i]);
        const minTemp = Math.round(daily.temperature_2m_min[i]);
        const weatherCode = daily.weather_code[i];
        const rainProb = daily.precipitation_probability_max[i];
        const rainAmount = daily.precipitation_sum[i];
        
        const { description, icon } = getWeatherDescription(weatherCode);
        
        const card = document.createElement('div');
        card.className = 'forecast-card';
        card.innerHTML = `
            <div class="forecast-day">${dayName}</div>
            <img src="${icon}" alt="${description}" class="forecast-icon">
            <div class="forecast-temp">${maxTemp}° / ${minTemp}°</div>
            <div class="forecast-desc">${description}</div>
            <div class="forecast-rain">💧 ${rainProb}%</div>
            ${rainAmount > 0 ? `<div class="forecast-humidity">🌧️ ${rainAmount.toFixed(1)}mm</div>` : ''}
        `;
        forecastContainer.appendChild(card);
    }
}

// 天气代码转换函数
function getWeatherDescription(code) {
    const descriptions = {
        0: { description: '晴天 Clear', icon: '☀️' },
        1: { description: '主要晴朗 Mostly clear', icon: '🌤️' },
        2: { description: '部分阴云 Partly cloudy', icon: '⛅' },
        3: { description: '阴天 Overcast', icon: '☁️' },
        45: { description: '雾 Foggy', icon: '🌫️' },
        48: { description: '沉积雾 Depositional rime fog', icon: '🌫️' },
        51: { description: '毛毛雨 Light drizzle', icon: '🌦️' },
        53: { description: '中等毛毛雨 Moderate drizzle', icon: '🌦️' },
        55: { description: '浓毛毛雨 Dense drizzle', icon: '🌧️' },
        61: { description: '小雨 Slight rain', icon: '🌧️' },
        63: { description: '中雨 Moderate rain', icon: '🌧️' },
        65: { description: '大雨 Heavy rain', icon: '⛈️' },
        71: { description: '小雪 Slight snow', icon: '🌨️' },
        73: { description: '中雪 Moderate snow', icon: '🌨️' },
        75: { description: '大雪 Heavy snow', icon: '❄️' },
        77: { description: '雪粒 Snow grains', icon: '🌨️' },
        80: { description: '小阵雨 Slight rain showers', icon: '🌦️' },
        81: { description: '中等阵雨 Moderate rain showers', icon: '⛈️' },
        82: { description: '暴雨 Violent rain showers', icon: '⛈️' },
        85: { description: '小阵雪 Slight snow showers', icon: '🌨️' },
        86: { description: '大阵雪 Heavy snow showers', icon: '❄️' },
        95: { description: '雷暴 Thunderstorm', icon: '⛈️' },
        96: { description: '冰雹雷暴 Thunderstorm with hail', icon: '⛈️' },
        99: { description: '雹 Hail', icon: '❄️' }
    };
    
    const result = descriptions[code] || { description: '未知 Unknown', icon: '🌡️' };
    
    // 转换为天气图标 URL（使用 emoji 简化）
    const iconMap = {
        '☀️': 'https://cdn.jsdelivr.net/npm/weather-icons/svg/svg/wi-day-sunny.svg',
        '🌤️': 'https://cdn.jsdelivr.net/npm/weather-icons/svg/svg/wi-day-partly-cloudy.svg',
        '⛅': 'https://cdn.jsdelivr.net/npm/weather-icons/svg/svg/wi-day-cloudy.svg',
        '☁️': 'https://cdn.jsdelivr.net/npm/weather-icons/svg/svg/wi-cloudy.svg',
        '🌫️': 'https://cdn.jsdelivr.net/npm/weather-icons/svg/svg/wi-fog.svg',
        '🌦️': 'https://cdn.jsdelivr.net/npm/weather-icons/svg/svg/wi-sprinkle.svg',
        '🌧️': 'https://cdn.jsdelivr.net/npm/weather-icons/svg/svg/wi-rain.svg',
        '⛈️': 'https://cdn.jsdelivr.net/npm/weather-icons/svg/svg/wi-thunderstorm.svg',
        '🌨️': 'https://cdn.jsdelivr.net/npm/weather-icons/svg/svg/wi-snow.svg',
        '❄️': 'https://cdn.jsdelivr.net/npm/weather-icons/svg/svg/wi-snowflake.svg'
    };
    
    return {
        description: result.description,
        icon: result.icon
    };
}

// 设置温度单位
function setUnit(unit) {
    if (currentUnit === unit) return;
    
    currentUnit = unit;
    if (unit === 'celsius') {
        celsiusBtn.classList.add('active');
        fahrenheitBtn.classList.remove('active');
    } else {
        fahrenheitBtn.classList.add('active');
        celsiusBtn.classList.remove('active');
    }
    
    // 重新获取天气数据
    fetchWeatherByCoordinates(currentLatitude, currentLongitude);
}

// 处理常用城市
async function handleFavoriteCity(city) {
    try {
        showLoading(true);
        const coordinates = await searchCity(city);
        if (coordinates) {
            currentLatitude = coordinates.latitude;
            currentLongitude = coordinates.longitude;
            await fetchWeatherByCoordinates(coordinates.latitude, coordinates.longitude);
            cityInput.value = '';
        }
    } catch (error) {
        showError('加载城市天气失败 / Failed to load city weather');
    } finally {
        showLoading(false);
    }
}

// 显示加载动画
function showLoading(show) {
    loadingSpinner.style.display = show ? 'flex' : 'none';
}

// 显示错误
function showError(message) {
    errorNotification.textContent = message;
    errorNotification.style.display = 'block';
    setTimeout(() => {
        errorNotification.style.display = 'none';
    }, 5000);
}

// 格式化时间
function formatTime(date) {
    return date.toLocaleTimeString('zh-CN', { 
        hour: '2-digit', 
        minute: '2-digit' 
    });
}