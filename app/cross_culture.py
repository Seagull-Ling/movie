import pandas as pd
import numpy as np
from collections import Counter
from .data_loader import data_loader

class CrossCultureAnalyzer:
    def __init__(self):
        self.df = data_loader.df
        self._map_countries()
    
    def _map_countries(self):
        self.country_mapping = {
            '中国大陆': '中国',
            '香港': '中国',
            '台湾': '中国',
            '美国': '美国',
            '英国': '英国',
            '日本': '日本',
            '韩国': '韩国',
            '法国': '法国',
            '德国': '德国',
            '意大利': '意大利',
            '西班牙': '西班牙',
            '印度': '印度',
            '加拿大': '加拿大',
            '澳大利亚': '澳大利亚',
            '俄罗斯': '俄罗斯',
            '巴西': '巴西',
            '墨西哥': '墨西哥',
            '阿根廷': '阿根廷',
            '瑞典': '欧洲其他',
            '挪威': '欧洲其他',
            '丹麦': '欧洲其他',
            '芬兰': '欧洲其他',
            '波兰': '欧洲其他',
            '荷兰': '欧洲其他',
            '比利时': '欧洲其他',
            '瑞士': '欧洲其他',
            '奥地利': '欧洲其他',
            '爱尔兰': '欧洲其他',
            '新西兰': '其他',
            '泰国': '亚洲其他',
            '新加坡': '亚洲其他',
            '伊朗': '亚洲其他',
            '土耳其': '亚洲其他',
        }
    
    def _get_region(self, country):
        return self.country_mapping.get(country, '其他')
    
    def get_regional_distribution(self):
        regional_counts = Counter()
        regional_ratings = {}
        
        for _, row in self.df.iterrows():
            for country in row['国家列表']:
                region = self._get_region(country)
                regional_counts[region] += 1
                
                if region not in regional_ratings:
                    regional_ratings[region] = []
                if pd.notna(row['评分']):
                    regional_ratings[region].append(row['评分'])
        
        regional_stats = []
        for region, count in regional_counts.most_common():
            ratings = regional_ratings.get(region, [])
            if len(ratings) > 0:
                avg_rating = np.mean(ratings)
                std_rating = np.std(ratings)
            else:
                avg_rating = 0
                std_rating = 0
            
            regional_stats.append({
                '地区': region,
                '电影数量': count,
                '平均评分': round(avg_rating, 2),
                '评分标准差': round(std_rating, 2),
                '电影数量占比': 0
            })
        
        total = sum(r['电影数量'] for r in regional_stats)
        for r in regional_stats:
            r['电影数量占比'] = round(r['电影数量'] / total * 100, 2)
        
        return regional_stats
    
    def get_genre_distribution_by_region(self, top_n_regions=5):
        regions = self.get_regional_distribution()
        top_regions = [r['地区'] for r in regions[:top_n_regions]]
        
        regional_genres = {region: Counter() for region in top_regions}
        
        for _, row in self.df.iterrows():
            movie_regions = set(self._get_region(c) for c in row['国家列表'])
            for region in movie_regions & set(top_regions):
                regional_genres[region].update(row['类型列表'])
        
        all_genres = set()
        for region in top_regions:
            all_genres.update(regional_genres[region].keys())
        
        genre_distribution = {}
        for genre in all_genres:
            genre_distribution[genre] = {}
            for region in top_regions:
                total = sum(regional_genres[region].values())
                count = regional_genres[region].get(genre, 0)
                genre_distribution[genre][region] = {
                    '数量': count,
                    '比例': round(count / total * 100, 2) if total > 0 else 0
                }
        
        return {
            'top_regions': top_regions,
            'genre_distribution': genre_distribution
        }
    
    def get_rating_comparison_by_region(self):
        regional_ratings = {}
        
        for _, row in self.df.iterrows():
            for country in row['国家列表']:
                region = self._get_region(country)
                if region not in regional_ratings:
                    regional_ratings[region] = {
                        'ratings': [],
                        'review_counts': []
                    }
                if pd.notna(row['评分']):
                    regional_ratings[region]['ratings'].append(row['评分'])
                if pd.notna(row['评价人数']):
                    regional_ratings[region]['review_counts'].append(row['评价人数'])
        
        comparison = []
        for region, data in regional_ratings.items():
            if len(data['ratings']) > 0:
                comparison.append({
                    '地区': region,
                    '电影数量': len(data['ratings']),
                    '平均评分': round(np.mean(data['ratings']), 2),
                    '评分中位数': round(np.median(data['ratings']), 2),
                    '评分最高': round(max(data['ratings']), 2),
                    '评分最低': round(min(data['ratings']), 2),
                    '平均评价人数': int(np.mean(data['review_counts'])) if len(data['review_counts']) > 0 else 0
                })
        
        comparison.sort(key=lambda x: x['平均评分'], reverse=True)
        
        return comparison
    
    def get_cultural_style_analysis(self):
        style_analysis = {
            '地区类型偏好': {},
            '评分分布差异': {},
            '热门演员地区分布': {}
        }
        
        regions = ['中国', '美国', '日本', '韩国', '欧洲其他', '印度']
        
        for region in regions:
            region_movies = self.df[
                self.df['国家列表'].apply(
                    lambda x: any(self._get_region(c) == region for c in x)
                )
            ]
            
            if len(region_movies) > 0:
                genre_counts = Counter()
                for genres in region_movies['类型列表']:
                    genre_counts.update(genres)
                
                style_analysis['地区类型偏好'][region] = {
                    genre: {
                        '数量': count,
                        '比例': round(count / len(region_movies) * 100, 2)
                    }
                    for genre, count in genre_counts.most_common(10)
                }
                
                ratings = region_movies[region_movies['评分'].notna()]['评分']
                if len(ratings) > 0:
                    style_analysis['评分分布差异'][region] = {
                        '高分比例(≥8.5)': round(len(ratings[ratings >= 8.5]) / len(ratings) * 100, 2),
                        '中等比例(7.0-8.4)': round(len(ratings[(ratings >= 7.0) & (ratings < 8.5)]) / len(ratings) * 100, 2),
                        '低分比例(<7.0)': round(len(ratings[ratings < 7.0]) / len(ratings) * 100, 2),
                        '平均评分': round(ratings.mean(), 2)
                    }
        
        all_actors = Counter()
        for _, row in self.df.iterrows():
            movie_regions = set(self._get_region(c) for c in row['国家列表'])
            for actor in row['演员列表']:
                for region in movie_regions:
                    all_actors[(actor, region)] += 1
        
        actor_by_region = {}
        for (actor, region), count in all_actors.most_common(100):
            if region not in actor_by_region:
                actor_by_region[region] = []
            if len(actor_by_region[region]) < 10:
                actor_by_region[region].append({
                    '演员': actor,
                    '电影数量': count
                })
        
        style_analysis['热门演员地区分布'] = actor_by_region
        
        return style_analysis
    
    def compare_regions(self, regions):
        comparison_data = []
        
        for region in regions:
            region_movies = self.df[
                self.df['国家列表'].apply(
                    lambda x: any(self._get_region(c) == region for c in x)
                )
            ]
            
            if len(region_movies) > 0:
                genre_counts = Counter()
                for genres in region_movies['类型列表']:
                    genre_counts.update(genres)
                
                ratings = region_movies[region_movies['评分'].notna()]['评分']
                
                comparison_data.append({
                    '地区': region,
                    '电影数量': len(region_movies),
                    '平均评分': round(ratings.mean(), 2) if len(ratings) > 0 else 0,
                    '热门类型': [g for g, _ in genre_counts.most_common(5)],
                    '类型多样性': len(genre_counts),
                    '平均评价人数': int(region_movies['评价人数'].mean())
                })
        
        return comparison_data

cross_culture_analyzer = CrossCultureAnalyzer()
