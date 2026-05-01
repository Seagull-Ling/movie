import pandas as pd
import numpy as np
from collections import Counter
from sklearn.preprocessing import MinMaxScaler
from sklearn.metrics.pairwise import cosine_similarity
from .data_loader import data_loader

class MovieRecommender:
    def __init__(self):
        self.df = data_loader.df
        self._build_feature_matrix()
    
    def _build_feature_matrix(self):
        all_genres = data_loader.get_all_genres()
        all_countries = data_loader.get_all_countries()
        
        n_movies = len(self.df)
        n_genres = len(all_genres)
        n_countries = len(all_countries)
        
        self.genre_to_idx = {g: i for i, g in enumerate(all_genres)}
        self.country_to_idx = {c: i for i, c in enumerate(all_countries)}
        
        features = np.zeros((n_movies, n_genres + n_countries + 3))
        
        for i, (_, row) in enumerate(self.df.iterrows()):
            for genre in row['类型列表']:
                if genre in self.genre_to_idx:
                    features[i, self.genre_to_idx[genre]] = 1
            
            for country in row['国家列表']:
                if country in self.country_to_idx:
                    features[i, n_genres + self.country_to_idx[country]] = 1
            
            features[i, -3] = row['评分'] / 10.0
            features[i, -2] = np.log1p(row['评价人数']) / 20.0
            features[i, -1] = (row['上映年份'] - 1980) / 50.0 if pd.notna(row['上映年份']) else 0.5
        
        self.features = features
        self.scaler = MinMaxScaler()
        self.features_normalized = self.scaler.fit_transform(features)
    
    def recommend_by_similarity(self, movie_idx, top_n=10, exclude_same=True):
        if movie_idx < 0 or movie_idx >= len(self.df):
            return []
        
        target_features = self.features_normalized[movie_idx].reshape(1, -1)
        similarities = cosine_similarity(target_features, self.features_normalized)[0]
        
        similar_indices = np.argsort(similarities)[::-1]
        
        recommendations = []
        seen = set()
        seen.add(movie_idx)
        
        for idx in similar_indices:
            if len(recommendations) >= top_n:
                break
            if idx in seen:
                continue
            
            movie = self.df.iloc[idx].to_dict()
            movie['相似度'] = float(similarities[idx])
            
            if exclude_same:
                movie_name = movie['电影名称']
                if movie_name not in seen:
                    seen.add(movie_name)
                    recommendations.append(movie)
            else:
                recommendations.append(movie)
        
        return recommendations
    
    def recommend_by_preferences(self, liked_genres=None, liked_actors=None, 
                                  preferred_countries=None, min_rating=7.0, top_n=10):
        scores = np.zeros(len(self.df))
        
        for i, (_, row) in enumerate(self.df.iterrows()):
            score = 0.0
            
            if liked_genres and len(liked_genres) > 0:
                movie_genres = row['类型列表']
                genre_match = len(set(movie_genres) & set(liked_genres))
                score += genre_match * 2.0
            
            if liked_actors and len(liked_actors) > 0:
                movie_actors = row['演员列表']
                actor_match = len(set(movie_actors) & set(liked_actors))
                score += actor_match * 1.5
            
            if preferred_countries and len(preferred_countries) > 0:
                movie_countries = row['国家列表']
                country_match = len(set(movie_countries) & set(preferred_countries))
                score += country_match * 1.0
            
            rating = row['评分']
            if rating >= min_rating:
                score += (rating - min_rating) * 0.5
            
            popularity = np.log1p(row['评价人数']) / 10.0
            score += popularity * 0.3
            
            scores[i] = score
        
        top_indices = np.argsort(scores)[::-1][:top_n * 2]
        
        recommendations = []
        seen = set()
        
        for idx in top_indices:
            if len(recommendations) >= top_n:
                break
            
            movie = self.df.iloc[idx].to_dict()
            movie['推荐分数'] = float(scores[idx])
            
            movie_name = movie['电影名称']
            if movie_name not in seen:
                seen.add(movie_name)
                recommendations.append(movie)
        
        return recommendations
    
    def get_popular_recommendations(self, top_n=10, genre=None):
        df = self.df.copy()
        
        if genre:
            df = df[df['类型列表'].apply(lambda x: genre in x)]
        
        df['热度分数'] = df['评分'] * np.log1p(df['评价人数'])
        df = df.sort_values('热度分数', ascending=False)
        
        recommendations = []
        seen = set()
        
        for _, row in df.iterrows():
            if len(recommendations) >= top_n:
                break
            movie_name = row['电影名称']
            if movie_name not in seen:
                seen.add(movie_name)
                recommendations.append(row.to_dict())
        
        return recommendations
    
    def recommend_by_movie_names(self, liked_movie_names, top_n=10):
        liked_indices = []
        for name in liked_movie_names:
            matches = self.df[self.df['电影名称'].str.contains(name, case=False, na=False)]
            if len(matches) > 0:
                liked_indices.append(matches.index[0])
        
        if len(liked_indices) == 0:
            return self.get_popular_recommendations(top_n)
        
        target_features = np.mean(self.features_normalized[liked_indices], axis=0).reshape(1, -1)
        similarities = cosine_similarity(target_features, self.features_normalized)[0]
        
        for idx in liked_indices:
            similarities[idx] = -1
        
        top_indices = np.argsort(similarities)[::-1][:top_n * 2]
        
        recommendations = []
        seen = set(liked_movie_names)
        
        for idx in top_indices:
            if len(recommendations) >= top_n:
                break
            
            movie = self.df.iloc[idx].to_dict()
            movie['相似度'] = float(similarities[idx])
            
            movie_name = movie['电影名称']
            if movie_name not in seen:
                seen.add(movie_name)
                recommendations.append(movie)
        
        return recommendations

movie_recommender = MovieRecommender()
