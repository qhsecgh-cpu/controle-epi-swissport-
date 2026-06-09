import React from 'react';

export default function Loading({ label = 'Carregando...' }) {
  return (
    <div className="loading-screen">
      <div className="spinner" />
      <p>{label}</p>
    </div>
  );
}
