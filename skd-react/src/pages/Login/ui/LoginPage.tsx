import { memo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ReactComponent as Logo } from '@/shared/assets/login-icon.svg';
import { Container, Box, TextField, Button } from '@mui/material';
import { LoginPageStyle } from './LoginPage.style';

const LoginPage = memo(() => {
    const navigate = useNavigate();

    const handleSubmit = useCallback((event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        localStorage.setItem('auth', JSON.stringify(data.get('email')));
        // console.log({
        //   email: data.get('email'),
        //   password: data.get('password'),
        // });
        navigate('/');
      }, [navigate]);

      return (
          <Container component="main" maxWidth="xs" sx={ LoginPageStyle.loginForm }>
              <Logo />
              <Box component="form" onSubmit={ handleSubmit } noValidate sx={ { mt: 1 } }>
                <TextField
                  margin="normal"
                  required
                  fullWidth
                  id="email"
                  label="Username"
                  name="email"
                  variant="standard"
                  autoFocus
                />
                <TextField
                  margin="normal"
                  required
                  fullWidth
                  name="password"
                  label="Password"
                  type="password"
                  id="password"
                  variant="standard"
                  autoComplete="current-password"
                />
                <Button
                  type="submit"
                  fullWidth
                  variant="contained"
                  sx={ LoginPageStyle.button }
                >
                  Sign In
                </Button>
              </Box>
              <Box sx={ LoginPageStyle.footer }>
                R-Soft ©, 2023
              </Box>
          </Container>
      );
});

export default LoginPage;