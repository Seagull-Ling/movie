import pandas as pd
import numpy as np
from collections import Counter
from .data_loader import data_loader

class TrendAnalyzer:
    def __init__(self):
        self.df = data_loader.df
    
    def get_movies_by_year(self, start_year=None, end_year=None):
        df = self.df[self.df['上映年份'].notna()].copy()
        df['上映年份'] = df['上映年份'].astype(int)
        
        if start_year is not None:
            df = df[df['上映年份'] >= start_year]
        if end_year is not None:
            df = df[df['上映年份'] <= end_year]
        
        year_stats = df.groupby('上映年份').agg({
            '电影名称': 'count',
            '评分': 'mean',
            '评价人数': 'sum'
        }).reset_index()
        
        year_stats.columns = ['年份', '电影数量', '平均评分', '总评价人数']
        year_stats['平均评分'] = year_stats['平均评分'].round(2)
        
        return year_stats.to_dict('records')
    
    def get_genre_trends(self, start_year=None, end_year=None, top_n=10):
        df = self.df[self.df['上映年份'].notna()].copy()
        df['上映年份'] = df['上映年份'].astype(int)
        
        if start_year is not None:
            df = df[df['上映年份'] >= start_year]
        if end_year is not None:
            df = df[df['上映年份'] <= end_year]
        
        all_genres = Counter()
        for genres in df['类型列表']:
            all_genres.update(genres)
        
        top_genres = [g for g, _ in all_genres.most_common(top_n)]
        
        genre_by_year = {}
        for year in df['上映年份'].unique():
            year_df = df[df['上映年份'] == year]
            year_genres = Counter()
            for genres in year_df['类型列表']:
                year_genres.update(genres)
            
            total = sum(year_genres.values())
            genre_by_year[year] = {
                genre: {
                    '数量': year_genres.get(genre, 0),
                    '比例': year_genres.get(genre, 0) / total * 100 if total > 0 else 0
                }
                for genre in top_genres
            }
        
        return {
            'top_genres': top_genres,
            'trends_by_year': genre_by_year
        }
    
    def get_genre_growth_analysis(self, period_years=5):
        df = self.df[self.df['上映年份'].notna()].copy()
        df['上映年份'] = df['上映年份'].astype(int)
        
        max_year = df['上映年份'].max()
        min_year = df['上映年份'].min()
        
        recent_years = df[df['上映年份'] >= (max_year - period_years + 1)]
        earlier_years = df[df['上映年份'] < (max_year - period_years + 1)]
        
        recent_genres = Counter()
        for genres in recent_years['类型列表']:
            recent_genres.update(genres)
        
        earlier_genres = Counter()
        for genres in earlier_years['类型列表']:
            earlier_genres.update(genres)
        
        all_genres = set(list(recent_genres.keys()) + list(earlier_genres.keys()))
        
        growth_analysis = []
        for genre in all_genres:
            recent_count = recent_genres.get(genre, 0)
            earlier_count = earlier_genres.get(genre, 0)
            
            if earlier_count > 0:
                growth_rate = (recent_count - earlier_count) / earlier_count * 100
            else:
                growth_rate = 100 if recent_count > 0 else 0
            
            growth_analysis.append({
                '类型': genre,
                f'近{period_years}年数量': recent_count,
                f'之前数量': earlier_count,
                '增长率': round(growth_rate, 2)
            })
        
        growth_analysis.sort(key=lambda x: x['增长率'], reverse=True)
        
        return growth_analysis
    
    def get_rating_trends_by_genre(self, genres=None):
        df = self.df[self.df['上映年份'].notna()].copy()
        df['上映年份'] = df['上映年份'].astype(int)
        
        if genres is None:
            all_genres = Counter()
            for g in df['类型列表']:
                all_genres.update(g)
            genres = [g for g, _ in all_genres.most_common(8)]
        
        trends = {}
        for genre in genres:
            genre_df = df[df['类型列表'].apply(lambda x: genre in x)]
            
            if len(genre_df) > 0:
                year_stats = genre_df.groupby('上映年份').agg({
                    '评分': 'mean',
                    '电影名称': 'count'
                }).reset_index()
                
                year_stats.columns = ['年份', '平均评分', '电影数量']
                year_stats['平均评分'] = year_stats['平均评分'].round(2)
                trends[genre] = year_stats.to_dict('records')
        
        return trends
    
    def get_industry_analysis(self):
        df = self.df.copy()
        
        genre_stats = {}
        all_genres = data_loader.get_all_genres()
        
        for genre in all_genres:
            genre_df = df[df['类型列表'].apply(lambda x: genre in x)]
            
            if len(genre_df) > 0:
                genre_stats[genre] = {
                    '电影数量': len(genre_df),
                    '平均评分': float(genre_df['评分'].mean().round(2)),
                    '评分标准差': float(genre_df['评分'].std().round(2)) if genre_df['评分'].std() is not np.nan else 0,
                    '平均评价人数': int(genre_df['评价人数'].mean()),
                    '最高评分': float(genre_df['评分'].max()),
                    '最低评分': float(genre_df['评分'].min())
                }
        
        all_actors = Counter()
        for actors in df['演员列表']:
            all_actors.update(actors)
        
        top_actors = [
            {'演员': actor, '电影数量': count}
            for actor, count in all_actors.most_common(20)
        ]
        
        return {
            'genre_stats': genre_stats,
            'top_actors': top_actors,
            'total_movies': len(df),
            'total_genres': len(all_genres)
        }
    
    def get_genre_rating_correlation(self):
        df = self.df.copy()
        all_genres = data_loader.get_all_genres()
        
        genre_ratings = []
        for genre in all_genres:
            genre_df = df[df['类型列表'].apply(lambda x: genre in x)]
            if len(genre_df) >= 5:
                genre_ratings.append({
                    '类型': genre,
                    '电影数量': len(genre_df),
                    '平均评分': float(genre_df['评分'].mean().round(2)),
                    '评分中位数': float(genre_df['评分'].median())
                })
        
        genre_ratings.sort(key=lambda x: x['平均评分'], reverse=True)
        
        return genre_ratings

trend_analyzer = TrendAnalyzer()
