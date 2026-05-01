import pandas as pd
import numpy as np
import os
from collections import Counter
from datetime import datetime

class DataLoader:
    def __init__(self):
        project_root = os.path.dirname(os.path.dirname(__file__))
        data_path = os.path.join(project_root, '原始数据', '原始数据', '电影数据.csv')
        self.df = pd.read_csv(data_path)
        self._preprocess_data()
    
    def _preprocess_data(self):
        self.df['评分'] = pd.to_numeric(self.df['评分'], errors='coerce')
        self.df['评价人数'] = pd.to_numeric(self.df['评价人数'], errors='coerce')
        self.df['短评数量'] = pd.to_numeric(self.df['短评数量'], errors='coerce')
        self.df['影评数量'] = pd.to_numeric(self.df['影评数量'], errors='coerce')
        
        self.df['上映年份'] = self.df['上映日期'].apply(self._extract_year)
        
        self.df['类型列表'] = self.df['类型'].astype(str).apply(
            lambda x: [t.strip() for t in x.split('/') if t.strip() and t.lower() != 'nan']
        )
        
        self.df['演员列表'] = self.df['主演'].astype(str).apply(
            lambda x: [a.strip() for a in x.split('/') if a.strip() and a.lower() != 'nan']
        )
        
        self.df['国家列表'] = self.df['制片国家/地区'].astype(str).apply(
            lambda x: [c.strip() for c in x.split('/') if c.strip() and c.lower() != 'nan']
        )
        
        for col in ['评分', '评价人数', '短评数量', '影评数量']:
            self.df[col] = self.df[col].fillna(0)
    
    def _extract_year(self, date_str):
        if pd.isna(date_str) or date_str is None:
            return None
        date_str = str(date_str)
        if '(' in date_str:
            date_str = date_str.split('(')[0].strip()
        try:
            if '-' in date_str:
                return int(date_str.split('-')[0])
            elif len(date_str) >= 4 and date_str[:4].isdigit():
                return int(date_str[:4])
        except:
            pass
        return None
    
    def get_all_movies(self):
        return self.df.to_dict('records')
    
    def get_movie_by_id(self, idx):
        if 0 <= idx < len(self.df):
            return self.df.iloc[idx].to_dict()
        return None
    
    def get_all_genres(self):
        all_genres = []
        for genres in self.df['类型列表']:
            all_genres.extend(genres)
        return sorted(list(set(all_genres)))
    
    def get_all_countries(self):
        all_countries = []
        for countries in self.df['国家列表']:
            all_countries.extend(countries)
        return sorted(list(set(all_countries)))
    
    def get_year_range(self):
        valid_years = self.df[self.df['上映年份'].notna()]['上映年份']
        if len(valid_years) > 0:
            return int(valid_years.min()), int(valid_years.max())
        return 1990, 2024
    
    def filter_movies(self, genres=None, countries=None, min_rating=None, max_rating=None, 
                       start_year=None, end_year=None):
        mask = pd.Series([True] * len(self.df))
        
        if genres and len(genres) > 0:
            genre_mask = self.df['类型列表'].apply(
                lambda x: any(g in x for g in genres)
            )
            mask = mask & genre_mask
        
        if countries and len(countries) > 0:
            country_mask = self.df['国家列表'].apply(
                lambda x: any(c in x for c in countries)
            )
            mask = mask & country_mask
        
        if min_rating is not None:
            mask = mask & (self.df['评分'] >= min_rating)
        
        if max_rating is not None:
            mask = mask & (self.df['评分'] <= max_rating)
        
        if start_year is not None:
            mask = mask & (self.df['上映年份'] >= start_year)
        
        if end_year is not None:
            mask = mask & (self.df['上映年份'] <= end_year)
        
        return self.df[mask].to_dict('records')

data_loader = DataLoader()
