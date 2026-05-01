import pandas as pd
import numpy as np
from .data_loader import data_loader

class QualityEvaluator:
    def __init__(self):
        self.df = data_loader.df
        self._calculate_quality_scores()
    
    def _calculate_quality_scores(self):
        df = self.df.copy()
        
        df['评分_norm'] = df['评分'] / 10.0
        
        df['评价人数_norm'] = np.log1p(df['评价人数']) / np.log1p(df['评价人数'].max())
        df['短评数量_norm'] = np.log1p(df['短评数量']) / np.log1p(df['短评数量'].max())
        df['影评数量_norm'] = np.log1p(df['影评数量']) / np.log1p(df['影评数量'].max())
        
        df['热度_norm'] = (
            df['评价人数_norm'] * 0.5 + 
            df['短评数量_norm'] * 0.3 + 
            df['影评数量_norm'] * 0.2
        )
        
        df['综合评分'] = (
            df['评分_norm'] * 0.6 + 
            df['热度_norm'] * 0.4
        ) * 10
        
        valid_ratings = df[df['评价人数'] > 0]
        if len(valid_ratings) > 0:
            mean_rating = valid_ratings['评分'].mean()
            std_rating = valid_ratings['评分'].std()
            
            df['评分偏差'] = df['评分'] - mean_rating
            
            def calculate_quality_level(row):
                if row['评价人数'] < 1000:
                    return 'D'
                elif row['综合评分'] >= 8.5:
                    return 'S'
                elif row['综合评分'] >= 7.5:
                    return 'A'
                elif row['综合评分'] >= 6.5:
                    return 'B'
                elif row['综合评分'] >= 5.5:
                    return 'C'
                else:
                    return 'D'
            
            df['质量等级'] = df.apply(calculate_quality_level, axis=1)
        else:
            df['评分偏差'] = 0
            df['质量等级'] = 'B'
        
        self.df_with_quality = df
    
    def get_movie_quality(self, movie_idx):
        if movie_idx < 0 or movie_idx >= len(self.df_with_quality):
            return None
        
        row = self.df_with_quality.iloc[movie_idx]
        return {
            '电影名称': row['电影名称'],
            '原始评分': float(row['评分']),
            '评价人数': int(row['评价人数']),
            '短评数量': int(row['短评数量']),
            '影评数量': int(row['影评数量']),
            '综合评分': float(row['综合评分'].round(2)),
            '质量等级': row['质量等级'],
            '评分偏差': float(row['评分偏差'].round(2)) if pd.notna(row['评分偏差']) else 0,
            '热度指数': float(row['热度_norm'].round(4))
        }
    
    def get_all_movies_with_quality(self, genres=None, min_rating=None, max_rating=None):
        df = self.df_with_quality
        
        if genres and len(genres) > 0:
            df = df[df['类型列表'].apply(lambda x: any(g in x for g in genres))]
        
        if min_rating is not None:
            df = df[df['评分'] >= min_rating]
        
        if max_rating is not None:
            df = df[df['评分'] <= max_rating]
        
        return df[[
            '电影名称', '评分', '评价人数', '短评数量', '影评数量',
            '综合评分', '质量等级', '类型', '上映年份', '制片国家/地区'
        ]].to_dict('records')
    
    def compare_movies(self, movie_indices):
        comparisons = []
        for idx in movie_indices:
            quality = self.get_movie_quality(idx)
            if quality:
                comparisons.append(quality)
        return comparisons
    
    def get_quality_distribution(self):
        level_counts = self.df_with_quality['质量等级'].value_counts().to_dict()
        level_order = ['S', 'A', 'B', 'C', 'D']
        return {level: level_counts.get(level, 0) for level in level_order}
    
    def get_genre_quality_stats(self):
        genre_quality = {}
        all_genres = data_loader.get_all_genres()
        
        for genre in all_genres:
            genre_movies = self.df_with_quality[
                self.df_with_quality['类型列表'].apply(lambda x: genre in x)
            ]
            
            if len(genre_movies) > 0:
                genre_quality[genre] = {
                    '电影数量': len(genre_movies),
                    '平均评分': float(genre_movies['评分'].mean().round(2)),
                    '平均综合评分': float(genre_movies['综合评分'].mean().round(2)),
                    '质量等级分布': genre_movies['质量等级'].value_counts().to_dict()
                }
        
        return genre_quality
    
    def get_rating_vs_reviews_correlation(self):
        df = self.df_with_quality[self.df_with_quality['评价人数'] > 0]
        
        correlation = df[['评分', '评价人数', '短评数量', '影评数量', '综合评分']].corr()
        
        return {
            '评分与评价人数相关性': float(correlation.loc['评分', '评价人数'].round(4)),
            '评分与短评数量相关性': float(correlation.loc['评分', '短评数量'].round(4)),
            '评分与影评数量相关性': float(correlation.loc['评分', '影评数量'].round(4)),
            '数据点数量': len(df)
        }

quality_evaluator = QualityEvaluator()
