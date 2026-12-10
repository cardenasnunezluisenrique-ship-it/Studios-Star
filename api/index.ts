 app.post('/api/ai/assist', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Debes iniciar sesión para usar INCOGNIT.' });
        return;
      }
      const idToken = authHeader.slice('Bearer '.length).trim();
      if (!idToken) {
        res.status(401).json({ error: 'Token de sesión inválido.' });
        return;
      }
