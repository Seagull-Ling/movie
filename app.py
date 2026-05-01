from flask import Flask, render_template, jsonify, request
from flask_cors import CORS
import json
import numpy as np
import pandas as pd
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.data_loader import data_loader
from app.recommendation import movie_recommender
from app.quality_evaluation import quality_evaluator
from app.trend_analysis import trend_analyzer
from app.cross_culture import cross_culture_analyzer

def json_nan_converter(obj):
    if isinstance(obj, dict):
        return {k: json_nan_converter(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [json_nan_converter(item) for item in obj]
    elif isinstance(obj, (np.float64, np.float32, np.float16)):
        if np.isnan(obj):
            return None
        return float(obj)
    elif isinstance(obj, (np.int64, np.int32, np.int16, np.int8)):
        return int(obj)
    elif isinstance(obj, (np.bool_)):
        return bool(obj)
    elif pd.isna(obj):
        return None
    elif isinstance(obj, np.ndarray):
        return json_nan_converter(obj.tolist())
    return obj

def safe_jsonify(data):
    converted = json_nan_converter(data)
    return json.dumps(converted, ensure_ascii=False), 200, {'Content-Type': 'application/json; charset=utf-8'}

app = Flask(__name__)
CORS(app)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/movies')
def get_movies():
    page = request.args.get('page', 1, type=int)
    per_page = request.args.get('per_page', 20, type=int)
    genre = request.args.get('genre', None)
    country = request.args.get('country', None)
    min_rating = request.args.get('min_rating', None, type=float)
    max_rating = request.args.get('max_rating', None, type=float)
    
    genres = [genre] if genre else None
    countries = [country] if country else None
    
    movies = data_loader.filter_movies(
        genres=genres,
        countries=countries,
        min_rating=min_rating,
        max_rating=max_rating
    )
    
    total = len(movies)
    start = (page - 1) * per_page
    end = start + per_page
    paginated = movies[start:end]
    
    return safe_jsonify({
        'movies': paginated,
        'total': total,
        'page': page,
        'per_page': per_page,
        'total_pages': (total + per_page - 1) // per_page
    })

@app.route('/api/movie/<int:idx>')
def get_movie(idx):
    movie = data_loader.get_movie_by_id(idx)
    if movie:
        return safe_jsonify(movie)
    return safe_jsonify({'error': 'Movie not found'}), 404

@app.route('/api/genres')
def get_genres():
    return safe_jsonify(data_loader.get_all_genres())

@app.route('/api/countries')
def get_countries():
    return safe_jsonify(data_loader.get_all_countries())

@app.route('/api/stats')
def get_stats():
    avg_rating = data_loader.df['评分'].mean()
    if pd.isna(avg_rating):
        avg_rating = 0
    
    return safe_jsonify({
        'total_movies': len(data_loader.df),
        'total_genres': len(data_loader.get_all_genres()),
        'total_countries': len(data_loader.get_all_countries()),
        'avg_rating': round(float(avg_rating) if not pd.isna(avg_rating) else 0, 2)
    })

@app.route('/api/year-range')
def get_year_range():
    min_year, max_year = data_loader.get_year_range()
    return safe_jsonify({'min_year': min_year, 'max_year': max_year})

@app.route('/api/recommend/similar/<int:movie_idx>')
def recommend_similar(movie_idx):
    top_n = request.args.get('top_n', 10, type=int)
    recommendations = movie_recommender.recommend_by_similarity(movie_idx, top_n=top_n)
    return safe_jsonify(recommendations)

@app.route('/api/recommend/preferences')
def recommend_by_preferences():
    genres = request.args.getlist('genre')
    countries = request.args.getlist('country')
    min_rating = request.args.get('min_rating', 7.0, type=float)
    top_n = request.args.get('top_n', 10, type=int)
    
    recommendations = movie_recommender.recommend_by_preferences(
        liked_genres=genres if genres else None,
        preferred_countries=countries if countries else None,
        min_rating=min_rating,
        top_n=top_n
    )
    return safe_jsonify(recommendations)

@app.route('/api/recommend/popular')
def recommend_popular():
    genre = request.args.get('genre', None)
    top_n = request.args.get('top_n', 10, type=int)
    recommendations = movie_recommender.get_popular_recommendations(top_n=top_n, genre=genre)
    return safe_jsonify(recommendations)

@app.route('/api/recommend/by-movies')
def recommend_by_movies():
    movie_names = request.args.getlist('movie')
    top_n = request.args.get('top_n', 10, type=int)
    recommendations = movie_recommender.recommend_by_movie_names(movie_names, top_n=top_n)
    return safe_jsonify(recommendations)

@app.route('/api/quality/<int:movie_idx>')
def get_quality(movie_idx):
    quality = quality_evaluator.get_movie_quality(movie_idx)
    if quality:
        return safe_jsonify(quality)
    return safe_jsonify({'error': 'Movie not found'}), 404

@app.route('/api/quality/all')
def get_all_quality():
    genres = request.args.getlist('genre')
    min_rating = request.args.get('min_rating', None, type=float)
    max_rating = request.args.get('max_rating', None, type=float)
    
    movies = quality_evaluator.get_all_movies_with_quality(
        genres=genres if genres else None,
        min_rating=min_rating,
        max_rating=max_rating
    )
    return safe_jsonify(movies)

@app.route('/api/quality/distribution')
def get_quality_distribution():
    return safe_jsonify(quality_evaluator.get_quality_distribution())

@app.route('/api/quality/genre-stats')
def get_genre_quality_stats():
    return safe_jsonify(quality_evaluator.get_genre_quality_stats())

@app.route('/api/quality/compare')
def compare_quality():
    indices = request.args.getlist('idx', type=int)
    comparisons = quality_evaluator.compare_movies(indices)
    return safe_jsonify(comparisons)

@app.route('/api/trend/by-year')
def get_trend_by_year():
    start_year = request.args.get('start_year', None, type=int)
    end_year = request.args.get('end_year', None, type=int)
    return safe_jsonify(trend_analyzer.get_movies_by_year(start_year, end_year))

@app.route('/api/trend/genre-trends')
def get_genre_trends():
    start_year = request.args.get('start_year', None, type=int)
    end_year = request.args.get('end_year', None, type=int)
    top_n = request.args.get('top_n', 10, type=int)
    return safe_jsonify(trend_analyzer.get_genre_trends(start_year, end_year, top_n))

@app.route('/api/trend/genre-growth')
def get_genre_growth():
    period_years = request.args.get('period', 5, type=int)
    return safe_jsonify(trend_analyzer.get_genre_growth_analysis(period_years))

@app.route('/api/trend/rating-by-genre')
def get_rating_by_genre():
    genres = request.args.getlist('genre')
    return safe_jsonify(trend_analyzer.get_rating_trends_by_genre(genres if genres else None))

@app.route('/api/trend/industry')
def get_industry_analysis():
    return safe_jsonify(trend_analyzer.get_industry_analysis())

@app.route('/api/trend/genre-rating-correlation')
def get_genre_rating_correlation():
    return safe_jsonify(trend_analyzer.get_genre_rating_correlation())

@app.route('/api/culture/regional-distribution')
def get_regional_distribution():
    return safe_jsonify(cross_culture_analyzer.get_regional_distribution())

@app.route('/api/culture/genre-by-region')
def get_genre_by_region():
    top_n = request.args.get('top_n', 5, type=int)
    return safe_jsonify(cross_culture_analyzer.get_genre_distribution_by_region(top_n))

@app.route('/api/culture/rating-comparison')
def get_rating_comparison():
    return safe_jsonify(cross_culture_analyzer.get_rating_comparison_by_region())

@app.route('/api/culture/style-analysis')
def get_style_analysis():
    return safe_jsonify(cross_culture_analyzer.get_cultural_style_analysis())

@app.route('/api/culture/compare-regions')
def compare_regions():
    regions = request.args.getlist('region')
    return safe_jsonify(cross_culture_analyzer.compare_regions(regions))

if __name__ == '__main__':
    print("启动电影分析系统...")
    print(f"数据加载完成，共 {len(data_loader.df)} 条电影记录")
    app.run(debug=True, host='0.0.0.0', port=5000)
