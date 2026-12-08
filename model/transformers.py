"""Runtime definitions of the transformers from the training notebook."""

import numpy as np
from sklearn.base import BaseEstimator, TransformerMixin


class ColumnDropper(BaseEstimator, TransformerMixin):
    def __init__(self, columns):
        self.columns = columns

    def fit(self, X, y=None):
        self.feature_names_in_ = np.asarray(X.columns, dtype=object)
        return self

    def transform(self, X):
        return X.drop(columns=self.columns, errors="ignore")

    def get_feature_names_out(self, input_features=None):
        if input_features is None:
            input_features = self.feature_names_in_
        return np.asarray([col for col in input_features if col not in self.columns], dtype=object)


class BooleanToNumeric(BaseEstimator, TransformerMixin):
    def fit(self, X, y=None):
        return self

    def transform(self, X):
        return np.asarray(X, dtype=float)


class Log1pTransformer(BaseEstimator, TransformerMixin):
    def __init__(self, indices):
        self.indices = indices

    def fit(self, X, y=None):
        return self

    def transform(self, X):
        X = np.array(X, dtype=float, copy=True)
        X[:, self.indices] = np.log1p(X[:, self.indices])
        return X

    def get_feature_names_out(self, input_features=None):
        return np.asarray(input_features, dtype=object)


class UpperWinsorizer(BaseEstimator, TransformerMixin):
    def __init__(self, indices, quantile=0.99):
        self.indices = indices
        self.quantile = quantile

    def fit(self, X, y=None):
        X = np.asarray(X, dtype=float)
        self.upper_limits_ = np.quantile(X[:, self.indices], self.quantile, axis=0)
        return self

    def transform(self, X):
        X = np.array(X, dtype=float, copy=True)
        for i, col_index in enumerate(self.indices):
            X[:, col_index] = np.clip(X[:, col_index], None, self.upper_limits_[i])
        return X

    def get_feature_names_out(self, input_features=None):
        return np.asarray(input_features, dtype=object)
